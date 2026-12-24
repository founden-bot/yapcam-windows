// The Microsoft Store's own checkout, for a packaged desktop app: which add-ons this app sells and at what price, which
// ones this person owns, and the Store's window to buy one. Node-API only, so one build fits every Electron version.
//
//   products(window: Buffer): Promise<{ id, token, title, price, owned }[]>   durable add-ons, price as the Store shows it
//   owned(window: Buffer): Promise<string[]>                                 the Product IDs they hold a licence for
//   buy(window: Buffer, id: string): Promise<"bought" | "owned" | "closed" | "network" | "server">
//
// `window` is BrowserWindow.getNativeWindowHandle(): the Store needs it before any other question, and shows its window
// over it. All three are called from Electron's main process, whose thread is the one that draws. Without the Store
// behind the app (not installed from it, for example) a promise is refused with Windows' own code, like "0x803F6107".
#include <node_api.h>
#include <windows.h>
#include <shobjidl_core.h>
#include <unknwn.h>
#include <winrt/Windows.Foundation.h>
#include <winrt/Windows.Foundation.Collections.h>
#include <winrt/Windows.Services.Store.h>

#include <cstdio>
#include <cstring>
#include <functional>
#include <iterator>
#include <memory>
#include <string>
#include <vector>

using namespace winrt::Windows::Foundation;
using namespace winrt::Windows::Services::Store;

namespace {

struct Product {
  std::string id, token, title, price;
  bool owned = false;
};

/** One question to the Store: filled in on whichever thread it answers on, handed over on the main one. */
struct Question {
  napi_deferred deferred = nullptr;
  napi_threadsafe_function done = nullptr;
  std::string error;
  std::function<napi_value(napi_env)> answer;
};

std::string Code(winrt::hresult code) {
  char text[16];
  std::snprintf(text, sizeof text, "0x%08X", static_cast<unsigned>(code.value));
  return text;
}

napi_value Text(napi_env env, const std::string& text) {
  napi_value value;
  napi_create_string_utf8(env, text.c_str(), text.size(), &value);
  return value;
}

void Hand(napi_env env, napi_value, void*, void* data) {
  std::unique_ptr<Question> question(static_cast<Question*>(data));
  if (!env) return;  // The app is closing.
  if (question->error.empty()) {
    napi_resolve_deferred(env, question->deferred, question->answer(env));
  } else {
    napi_value error;
    napi_create_error(env, nullptr, Text(env, question->error), &error);
    napi_reject_deferred(env, question->deferred, error);
  }
}

void Finish(Question* question) {
  napi_threadsafe_function done = question->done;
  if (napi_call_threadsafe_function(done, question, napi_tsfn_blocking) != napi_ok) delete question;
  napi_release_threadsafe_function(done, napi_tsfn_release);
}

/** Waits for one of the Store's answers without holding a thread, and lets `read` turn it into ours. */
template <typename Result, typename Read>
void When(IAsyncOperation<Result> const& asked, Question* question, Read read) {
  asked.Completed([question, read](IAsyncOperation<Result> const& operation, AsyncStatus status) {
    try {
      if (status == AsyncStatus::Completed) read(operation.GetResults());
      else question->error = Code(operation.ErrorCode());
    } catch (winrt::hresult_error const& error) {
      question->error = Code(error.code());
    } catch (...) {
      question->error = "unknown";
    }
    Finish(question);
  });
}

StoreContext StoreFor(HWND window) {
  StoreContext store = StoreContext::GetDefault();
  winrt::check_hresult(store.as<IInitializeWithWindow>()->Initialize(window));
  return store;
}

/** The part every call shares: its promise, its window handle, and an error at once when Windows refuses to ask. */
template <typename Ask>
napi_value Promise(napi_env env, napi_callback_info info, Ask ask) {
  size_t count = 2;
  napi_value args[2] = {};
  napi_get_cb_info(env, info, &count, args, nullptr, nullptr);
  void* bytes = nullptr;
  size_t length = 0;
  bool isBuffer = false;
  if (count > 0) napi_is_buffer(env, args[0], &isBuffer);
  if (isBuffer) napi_get_buffer_info(env, args[0], &bytes, &length);
  if (length < sizeof(HWND)) {
    napi_throw_type_error(env, nullptr, "The first argument is a window's native handle");
    return nullptr;
  }
  HWND window;
  std::memcpy(&window, bytes, sizeof window);
  std::string text;
  if (count > 1) {
    size_t size = 0;
    if (napi_get_value_string_utf8(env, args[1], nullptr, 0, &size) == napi_ok) {
      text.resize(size + 1);
      napi_get_value_string_utf8(env, args[1], text.data(), text.size(), &size);
      text.resize(size);
    }
  }
  auto* question = new Question;
  napi_value promise;
  napi_create_promise(env, &question->deferred, &promise);
  napi_create_threadsafe_function(env, nullptr, nullptr, Text(env, "yapcam-store"), 0, 1, nullptr, nullptr, nullptr, Hand, &question->done);
  try {
    ask(StoreFor(window), question, text);
  } catch (winrt::hresult_error const& error) {
    question->error = Code(error.code());
    Finish(question);
  } catch (...) {
    question->error = "unknown";
    Finish(question);
  }
  return promise;
}

napi_value Products(napi_env env, napi_callback_info info) {
  return Promise(env, info, [](StoreContext const& store, Question* question, std::string const&) {
    auto kinds = winrt::single_threaded_vector<winrt::hstring>({L"Durable"});
    When(store.GetAssociatedStoreProductsAsync(kinds), question, [question](StoreProductQueryResult const& result) {
      auto products = std::make_shared<std::vector<Product>>();
      for (auto const& entry : result.Products()) {
        StoreProduct one = entry.Value();
        products->push_back({winrt::to_string(one.StoreId()), winrt::to_string(one.InAppOfferToken()), winrt::to_string(one.Title()),
                             winrt::to_string(one.Price().FormattedPrice()), one.IsInUserCollection()});
      }
      if (products->empty() && result.ExtendedError().value < 0) question->error = Code(result.ExtendedError());
      question->answer = [products](napi_env env) {
        napi_value list;
        napi_create_array(env, &list);
        uint32_t at = 0;
        for (auto const& one : *products) {
          napi_value item, owned;
          napi_create_object(env, &item);
          napi_get_boolean(env, one.owned, &owned);
          napi_set_named_property(env, item, "id", Text(env, one.id));
          napi_set_named_property(env, item, "token", Text(env, one.token));
          napi_set_named_property(env, item, "title", Text(env, one.title));
          napi_set_named_property(env, item, "price", Text(env, one.price));
          napi_set_named_property(env, item, "owned", owned);
          napi_set_element(env, list, at++, item);
        }
        return list;
      };
    });
  });
}

napi_value Owned(napi_env env, napi_callback_info info) {
  return Promise(env, info, [](StoreContext const& store, Question* question, std::string const&) {
    When(store.GetAppLicenseAsync(), question, [question](StoreAppLicense const& license) {
      if (!license) {
        question->error = "no licence";
        return;
      }
      // Only licences that hold are listed, by Windows' own word; their key is the add-on's Store ID with its edition.
      auto tokens = std::make_shared<std::vector<std::string>>();
      for (auto const& entry : license.AddOnLicenses()) tokens->push_back(winrt::to_string(entry.Value().InAppOfferToken()));
      question->answer = [tokens](napi_env env) {
        napi_value list;
        napi_create_array(env, &list);
        uint32_t at = 0;
        for (auto const& token : *tokens) napi_set_element(env, list, at++, Text(env, token));
        return list;
      };
    });
  });
}

napi_value Buy(napi_env env, napi_callback_info info) {
  return Promise(env, info, [](StoreContext const& store, Question* question, std::string const& id) {
    When(store.RequestPurchaseAsync(winrt::to_hstring(id)), question, [question](StorePurchaseResult const& result) {
      std::string outcome = "server";
      switch (result.Status()) {
        case StorePurchaseStatus::Succeeded: outcome = "bought"; break;
        case StorePurchaseStatus::AlreadyPurchased: outcome = "owned"; break;
        case StorePurchaseStatus::NotPurchased: outcome = "closed"; break;
        case StorePurchaseStatus::NetworkError: outcome = "network"; break;
        default: break;
      }
      // "Closed" with a code behind it was no choice of theirs: the Store refused, and the code says why.
      if (outcome == "closed" && result.ExtendedError().value < 0) question->error = Code(result.ExtendedError());
      question->answer = [outcome](napi_env env) { return Text(env, outcome); };
    });
  });
}

napi_value Init(napi_env env, napi_value exports) {
  const napi_property_descriptor all[] = {
      {"products", nullptr, Products, nullptr, nullptr, nullptr, napi_enumerable, nullptr},
      {"owned", nullptr, Owned, nullptr, nullptr, nullptr, napi_enumerable, nullptr},
      {"buy", nullptr, Buy, nullptr, nullptr, nullptr, napi_enumerable, nullptr},
  };
  napi_define_properties(env, exports, std::size(all), all);
  return exports;
}

}  // namespace

NAPI_MODULE(yapcam_store, Init)
