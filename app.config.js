import 'dotenv/config';
export default {
  expo: {
    name: 'Travellous',
    slug: 'travellous',
    version: '1.0.0',
    orientation: 'portrait',
    icon: './assets/icon.png',
    userInterfaceStyle: 'light',
    splash: {
      image: './assets/splash.png',
      resizeMode: 'contain',
      backgroundColor: '#ffffff',
    },
    assetBundlePatterns: ['**/*'],
    ios: {
      supportsTablet: true,
      infoPlist: {
        NSLocationWhenInUseUsageDescription:
          'Ứng dụng cần vị trí của bạn để hiển thị các nhà hàng gần đó.',
      },
    },
    extra: {
      googleMapsApiKey: 'AIzaSyCxjhcMFqIxdZ-NKChdVM5P-u93kzxX9EI',
    },
    android: {
      adaptiveIcon: {
        foregroundImage: './assets/adaptive-icon.png',
        backgroundColor: '#ffffff',
      },
      package: 'com.hehe.travellous',
      permissions: [
        'android.permission.ACCESS_FINE_LOCATION',
        'android.permission.ACCESS_COARSE_LOCATION',
      ],
      config: {
        googleMaps: {
          apiKey: 'AIzaSyCxjhcMFqIxdZ-NKChdVM5P-u93kzxX9EI',
        },
      },
    },
    web: {
      favicon: './assets/favicon.png',
    },
  },
};
