import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  ScrollView,
  ViewStyle,
  ImageStyle,
  TextStyle,
  TouchableOpacity,
  Alert,
  StyleSheet,
  ActivityIndicator,
  Modal,
} from 'react-native';

import {text} from '../../text';
import {svg} from '../../assets/svg';
import {sizes} from '../../constants';
import {theme} from '../../constants';
import {components} from '../../components';
import {useAppNavigation} from '../../hooks';
import BottomTabBar from '../../navigation/BottomTabBar';
import {
  useGetCategoriesQuery,
  useGetProductsQuery,
} from '../../store/slices/apiSlice';
import * as Location from 'expo-location';
import RouteInput from '../../components/RouteInput';

type LocationCoords = {
  latitude: number;
  longitude: number;
};

const Menu: React.FC = (): JSX.Element => {
  const navigation = useAppNavigation();
  const [mode, setMode] = useState<'search' | 'plan'>('search');
  const [isLoading, setIsLoading] = useState(false);
  useEffect(() => {
    (async () => {
      let {status} = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          'Chưa cấp quyền',
          'Ứng dụng cần quyền vị trí để tìm đường.',
        );
        return;
      }
    })();
  }, []);

  const handleConfirmRoute = async (from: string, destinations: string[]) => {
    console.log('🔍 Bắt đầu geocode tuyến đường (tuần tự)...');
    setIsLoading(true);

    // 1️⃣ Lọc các điểm đến hợp lệ (không rỗng)
    const validDestinationNames = destinations.filter(
      (dest) => dest.trim() !== '',
    );

    if (!from.trim()) {
      Alert.alert('Thiếu thông tin', 'Bạn cần nhập điểm xuất phát.');
      setIsLoading(false);
      return;
    }

    if (validDestinationNames.length === 0) {
      Alert.alert('Thiếu thông tin', 'Bạn cần nhập ít nhất 1 điểm đến.');
      setIsLoading(false);
      return;
    }

    try {
      const fromGeocoded = await Location.geocodeAsync(from);
      if (fromGeocoded.length === 0) {
        Alert.alert('Lỗi', `Không tìm thấy tọa độ cho: ${from}`);
        setIsLoading(false);
        return;
      }

      const originCoords: LocationCoords = {
        latitude: fromGeocoded[0].latitude,
        longitude: fromGeocoded[0].longitude,
      };
      const destinationCoords: LocationCoords[] = [];
      const finalDestinationNames: string[] = [];

      for (const name of validDestinationNames) {
        console.log(`📍 Đang geocode: ${name}...`);
        const result = await Location.geocodeAsync(name);

        if (result.length > 0) {
          destinationCoords.push({
            latitude: result[0].latitude,
            longitude: result[0].longitude,
          });
          finalDestinationNames.push(name);
        } else {
          Alert.alert('Bỏ qua', `Không tìm thấy tọa độ cho: ${name}`);
        }
      }
      if (destinationCoords.length === 0) {
        Alert.alert('Lỗi', 'Không tìm thấy tọa độ cho bất kỳ điểm đến nào.');
        setIsLoading(false);
        return;
      }

      console.log('✅ Geocode thành công! Điều hướng đến MapScreen...');
      setIsLoading(false);
      navigation.navigate('MapScreen', {
        origin: originCoords,
        destinations: destinationCoords,
        originName: from,
        destinationNames: finalDestinationNames,
      });
    } catch (error) {
      console.error(' Lỗi geocoding nghiêm trọng:', error);
      Alert.alert('Lỗi', 'Đã xảy ra lỗi khi tìm kiếm tọa độ.');
      setIsLoading(false);
    }
  };

  const {data: categoryData, isLoading: categoryLoading} =
    useGetCategoriesQuery();
  const {data: productsData, isLoading: productsLoading} =
    useGetProductsQuery();

  const categories = Array.isArray(categoryData) ? categoryData : [];
  const dishes = Array.isArray(productsData) ? productsData : [];

  const renderStatusBar = () => <components.StatusBar />;

  const renderHeader = () => (
    <components.Header
      basket={true}
      user={true}
      userImage={true}
      userName={true}
    />
  );

  const renderSearchBar = () => (
    <View style={styles.searchContainer}>
      <TouchableOpacity
        style={styles.searchButton}
        onPress={() => setMode('plan')}
      >
        <View style={styles.searchIconBox}>
          <svg.SearchSvg />
        </View>
        <Text style={styles.textInput}>Tìm kiếm địa điểm...</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.filterButton}>
        <svg.FilterSvg />
      </TouchableOpacity>
    </View>
  );

  const renderPlanRouteUI = () => (
    <View style={styles.routeInputContainer}>
      <RouteInput onConfirm={handleConfirmRoute} />
      <TouchableOpacity
        style={styles.cancelButton}
        onPress={() => setMode('search')}
      >
        <Text style={styles.cancelButtonText}>Hủy</Text>
      </TouchableOpacity>
    </View>
  );
  const renderLoadingOverlay = () => {
    return (
      <Modal
        transparent={true}
        animationType='none'
        visible={isLoading} // Chỉ hiển thị khi isLoading = true
      >
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size='large' color={theme.colors.white} />
          <Text style={styles.loadingText}>Đang tìm tọa độ...</Text>
        </View>
      </Modal>
    );
  };
  const renderContent = () => {
    if (categoryLoading || productsLoading) {
      return <components.Loader />;
    }
    const blockWidth = sizes.width / 2 - 27.7;
    const scrollViewStyle: ViewStyle = {
      flexGrow: 1,
      paddingTop: 20,
      paddingHorizontal: 20,
      paddingBottom: 20,
      flexDirection: 'row',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      zIndex: 1, // Giữ thứ tự hiển thị trên các thành phần khác
    };

    const touchableOpacityStyle: ViewStyle = {
      width: blockWidth,
      height: blockWidth,
      marginBottom: 15,
      backgroundColor: theme.colors.white,
      borderRadius: 10,
    };

    const imageBackgroundStyle: ImageStyle = {
      width: blockWidth,
      height: blockWidth,
      paddingHorizontal: 20,
      paddingVertical: 10,
      justifyContent: 'flex-end',
    };

    const textStyle: TextStyle = {
      color: theme.colors.mainColor,
      textTransform: 'capitalize',
    };

    return (
      <ScrollView contentContainerStyle={scrollViewStyle}>
        {categories.map((item, index) => (
          <TouchableOpacity
            key={item.id}
            style={touchableOpacityStyle}
            onPress={() => {
              navigation.navigate('Menulist', {category: item.name});
            }}
          >
            <components.ImageBackground
              source={{uri: item.image}}
              imageStyle={{borderRadius: 10}}
              style={imageBackgroundStyle}
              resizeMode='cover'
            >
              <text.T16 numberOfLines={1} style={textStyle}>
                {item.name}
              </text.T16>
            </components.ImageBackground>
          </TouchableOpacity>
        ))}
      </ScrollView>
    );
  };

  return (
    <components.SmartView>
      {renderStatusBar()}
      {renderHeader()}
      {mode === 'search' ? renderSearchBar() : renderPlanRouteUI()}
      {renderContent()}
      <BottomTabBar />
      <components.HomeIndicator />
      {renderLoadingOverlay()}
    </components.SmartView>
  );
};

const styles = StyleSheet.create({
  searchContainer: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginTop: 10,
    zIndex: 1000,
    alignItems: 'center',
  },
  filterButton: {
    backgroundColor: theme.colors.white,
    borderRadius: 10,
    height: 50,
    width: 50,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 5,
  },
  searchButton: {
    backgroundColor: theme.colors.white,
    borderRadius: 10,
    height: 50,
    paddingLeft: 10,
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  searchIconBox: {
    backgroundColor: theme.colors.mainTurquoise,
    width: 40,
    height: 40,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  textInput: {
    flex: 1,
    height: '100%',
    ...theme.fonts.DMSans_400Regular,
    fontSize: 16,
    color: theme.colors.textColor,
    marginLeft: 10,
    textAlignVertical: 'center',
  },
  routeInputContainer: {
    position: 'absolute',
    top: 60,
    left: 0,
    right: 0,
    zIndex: 1000,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    paddingTop: 10,
    paddingBottom: 20,
    paddingHorizontal: 20,
  },
  cancelButton: {
    alignSelf: 'center',
    marginTop: 10,
    paddingVertical: 5,
    paddingHorizontal: 15,
    backgroundColor: '#eee',
    borderRadius: 20,
  },
  cancelButtonText: {
    color: '#555',
    fontSize: 14,
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject, // Chiếm toàn màn hình
    backgroundColor: 'rgba(0, 0, 0, 0.6)', // Nền đen mờ
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 9999, // Nổi lên trên tất cả
  },
  loadingText: {
    color: 'white',
    marginTop: 10,
    fontSize: 16,
  },
});

export default Menu;
