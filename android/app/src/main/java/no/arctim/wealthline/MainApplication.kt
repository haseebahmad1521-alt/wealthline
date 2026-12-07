package no.arctim.wealthline

import android.app.Application
import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.ReactNativeApplicationEntryPoint.loadReactNative
import com.facebook.react.defaults.DefaultReactHost.getDefaultReactHost
import com.facebook.react.modules.network.OkHttpClientFactory
import com.facebook.react.modules.network.OkHttpClientProvider

class MainApplication : Application(), ReactApplication {

  override val reactHost: ReactHost by lazy {
    getDefaultReactHost(
      context = applicationContext,
      packageList =
        PackageList(this).packages.apply {
          // Packages that cannot be autolinked yet can be added manually here, for example:
          // add(MyReactNativePackage())
        },
    )
  }

  override fun onCreate() {
    super.onCreate()
    // Wikimedia answers 403 to OkHttp's default User-Agent, which left every portrait blank. One client for fetch,
    // Image and SVG images (Fresco is built from this provider), so set the app's own name on all of them.
    OkHttpClientProvider.setOkHttpClientFactory(OkHttpClientFactory {
      OkHttpClientProvider.createClientBuilder(this)
        .addInterceptor { chain ->
          chain.proceed(chain.request().newBuilder().header("User-Agent", "Wealthline/${BuildConfig.VERSION_NAME} (Android; https://wealthline.arctim.no)").build())
        }
        .build()
    })
    loadReactNative(this)
  }
}
