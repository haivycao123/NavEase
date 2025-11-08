// === MapScreen.tsx ===

import React, {useRef, useEffect, useMemo, useState, useCallback} from 'react';
import {
  View,
  StyleSheet,
  Text,
  ActivityIndicator,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import MapView, {Marker, PROVIDER_GOOGLE, Polyline} from 'react-native-maps';
import {useRoute, RouteProp} from '@react-navigation/native';
import BottomSheet, {
  BottomSheetView,
  BottomSheetScrollView,
} from '@gorhom/bottom-sheet';
import {Ionicons} from '@expo/vector-icons';
import {components} from '../components';
import {theme} from '../constants';

// === 🔑 Thay API key của bạn tại đây ===
const GEOAPIFY_API_KEY = '042e5cf3c5dc4cedb559cb95b9c316b5';

// === Định nghĩa kiểu dữ liệu ===
type LocationCoords = {
  latitude: number;
  longitude: number;
};
type MapScreenParams = {
  origin: LocationCoords;
  destinations: LocationCoords[];
  originName: string;
  destinationNames: string[];
};
type MapScreenRouteProp = RouteProp<{Params: MapScreenParams}, 'Params'>;

type GeoapifyMode = 'drive' | 'motorcycle' | 'bicycle' | 'walk';
type Category = 'Smart Route' | 'Planning' | 'Weather Info' | 'Traffic Alert';

type GeoapifyRouteLeg = {
  distance: number;
  time: number;
  steps: {instruction: {text: string}; distance: number}[];
};

type AdviceResponse = {
  weather_advice: string;
  route_advice: string;
  traffic_alert: string;
  other_tips: string;
  recommended_mode: GeoapifyMode;
};

const MapScreen: React.FC = () => {
  const route = useRoute<MapScreenRouteProp>();
  const mapRef = useRef<MapView>(null);
  const bottomSheetRef = useRef<BottomSheet>(null);
  const {origin, destinations, originName, destinationNames} = route.params;

  const allMarkers = useMemo(
    () => [origin, ...destinations],
    [origin, destinations],
  );
  const snapPoints = useMemo(() => ['25%', '50%', '80%'], []);

  // === State ===
  const [advice, setAdvice] = useState<AdviceResponse | null>(null);
  const [adviceError, setAdviceError] = useState<string | null>(null);
  const [isLoadingAdvice, setIsLoadingAdvice] = useState(true);

  const [isLoadingRoutes, setIsLoadingRoutes] = useState(true);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [routeCoordinates, setRouteCoordinates] = useState<LocationCoords[]>(
    [],
  );
  const [routeLegs, setRouteLegs] = useState<GeoapifyRouteLeg[]>([]);
  const [selectedCategory, setSelectedCategory] =
    useState<Category>('Smart Route');
  const [selectedMode, setSelectedMode] = useState<GeoapifyMode>('drive');
  const [aiRecommendedMode, setAiRecommendedMode] =
    useState<GeoapifyMode | null>(null);

  // === Gọi API AI ===
  const fetchAdvice = useCallback(async () => {
    setIsLoadingAdvice(true);
    setAdvice(null);
    setAdviceError(null);
    try {
      const response = await fetch(
        'http://10.0.2.2:8000/api/get-travel-advice/',
        {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            origin,
            destinations,
            originName,
            destinationNames,
          }),
        },
      );
      const data = await response.json();
      if (response.ok) {
        setAdvice(data.advice);
        setAiRecommendedMode(data.advice.recommended_mode);
        return data.advice.recommended_mode;
      } else {
        setAdviceError(`Lỗi từ server AI: ${data.error}`);
        return null;
      }
    } catch (e) {
      console.error('Lỗi gọi API trợ lý:', e);
      setAdviceError('Không thể kết nối đến máy chủ AI.');
      return null;
    } finally {
      setIsLoadingAdvice(false);
    }
  }, [origin, destinations, originName, destinationNames]);

  // === Gọi API Geoapify ===
  const fetchGeoapifyRoutes = useCallback(
    async (mode: GeoapifyMode) => {
      setIsLoadingRoutes(true);
      setRouteError(null);
      setRouteCoordinates([]);
      setRouteLegs([]);

      if (GEOAPIFY_API_KEY.includes('YOUR_')) {
        setRouteError('⚠️ Vui lòng thêm API Key Geoapify hợp lệ ở đầu file.');
        setIsLoadingRoutes(false);
        return;
      }

      const waypoints = [origin, ...destinations]
        .map((p) => `${p.latitude},${p.longitude}`)
        .join('|');
      const url = `https://api.geoapify.com/v1/routing?waypoints=${waypoints}&mode=${mode}&details=instruction_details&apiKey=${GEOAPIFY_API_KEY}`;

      try {
        const response = await fetch(url);
        const data = await response.json();
        if (!response.ok)
          throw new Error(data.message || 'Lỗi khi tải lộ trình Geoapify');
        if (data.features && data.features.length > 0) {
          const coordsNested = data.features[0].geometry.coordinates;
          const flatCoords = coordsNested.flat().map((p: number[]) => ({
            latitude: p[1],
            longitude: p[0],
          }));
          setRouteCoordinates(flatCoords);
          setRouteLegs(data.features[0].properties.legs);
        } else {
          setRouteError('Không tìm thấy lộ trình cho phương tiện này.');
        }
      } catch (e: any) {
        console.error('Lỗi gọi API Geoapify:', e);
        setRouteError(`Không thể tải lộ trình: ${e.message}`);
      } finally {
        setIsLoadingRoutes(false);
      }
    },
    [origin, destinations],
  );

  // === useEffect: Khởi tạo ===
  useEffect(() => {
    if (mapRef.current) {
      mapRef.current.fitToCoordinates(allMarkers, {
        edgePadding: {top: 100, right: 50, bottom: 200, left: 50},
        animated: true,
      });
    }

    const initialFetch = async () => {
      const recommendedMode = await fetchAdvice();
      if (recommendedMode) {
        setSelectedMode(recommendedMode);
        await fetchGeoapifyRoutes(recommendedMode);
      } else {
        await fetchGeoapifyRoutes('drive');
      }
    };
    initialFetch();
  }, [allMarkers, fetchAdvice, fetchGeoapifyRoutes]);

  // === Chuyển mode ===
  const handleModeChange = (mode: GeoapifyMode) => {
    setSelectedMode(mode);
    fetchGeoapifyRoutes(mode);
  };

  // === Tabs trong Bottom Sheet ===
  const renderCategoryTabs = () => {
    const categories: Category[] = [
      'Smart Route',
      'Planning',
      'Weather Info',
      'Traffic Alert',
    ];
    return (
      <View style={styles.tabContainer}>
        {categories.map((cat) => (
          <TouchableOpacity
            key={cat}
            style={[
              styles.tabButton,
              selectedCategory === cat && styles.tabActive,
            ]}
            onPress={() => setSelectedCategory(cat)}
          >
            <Text
              style={[
                styles.tabText,
                selectedCategory === cat && styles.tabTextActive,
              ]}
            >
              {cat}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    );
  };

  const renderSelectedCategoryContent = () => {
    // ===  TAB SMART ROUTE ===
    if (selectedCategory === 'Smart Route') {
      return (
        <View>
          {renderModeSelector()}

          <Text style={styles.sectionTitle}> Chi tiết Lộ trình</Text>

          {isLoadingRoutes && (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size='small' color={theme.colors.mainColor} />
              <Text style={{marginTop: 5}}>Đang tải lộ trình...</Text>
            </View>
          )}

          {routeError && !isLoadingRoutes && (
            <Text style={styles.errorText}>{routeError}</Text>
          )}

          {!isLoadingRoutes &&
            !routeError &&
            routeLegs.length > 0 &&
            routeLegs.map((leg, i) => (
              <View key={i} style={styles.legContainer}>
                <Text style={styles.legTitle}>
                  Chặng {i + 1} ({Math.round(leg.distance / 1000)} km -{' '}
                  {Math.round(leg.time / 60)} phút)
                </Text>

                {leg.steps.map((step, idx) => (
                  <View key={idx} style={styles.stepContainer}>
                    <Ionicons
                      name='arrow-forward-circle-outline'
                      size={18}
                      color={theme.colors.mainColor}
                      style={styles.stepIcon}
                    />
                    <Text style={styles.stepText}>
                      {step.instruction.text} ({Math.round(step.distance)} m)
                    </Text>
                  </View>
                ))}
              </View>
            ))}

          <Text style={styles.sectionTitle}> Lời khuyên từ AI</Text>

          {isLoadingAdvice && (
            <ActivityIndicator size='small' style={{marginTop: 10}} />
          )}

          {adviceError && !isLoadingAdvice && (
            <Text style={styles.errorText}>{adviceError}</Text>
          )}

          {!isLoadingAdvice && !adviceError && (
            <>
              <Text>{advice?.route_advice}</Text>
              <Text style={styles.sectionTitle}>Lời khuyên khác:</Text>
              <Text>{advice?.other_tips}</Text>
            </>
          )}
        </View>
      );
    }

    // === 📍 TAB PLANNING ===
    if (selectedCategory === 'Planning') {
      const allStops = [originName, ...destinationNames];
      return (
        <View>
          <Text style={styles.sectionTitle}>📍 Kế hoạch điểm dừng</Text>

          <View style={styles.timelineContainer}>
            {allStops.map((stopName, index) => {
              const isFirst = index === 0;
              const isLast = index === allStops.length - 1;

              return (
                <View key={index}>
                  {/* --- Đường gạch nối giữa các điểm --- */}
                  {!isFirst && (
                    <View style={styles.timelineSegment}>
                      <View style={styles.timelineIconContainer}>
                        <View style={styles.timelineDash} />
                      </View>
                    </View>
                  )}

                  {/* --- Điểm dừng (icon + tên) --- */}
                  <View style={styles.timelineSegment}>
                    <View style={styles.timelineIconContainer}>
                      <Ionicons
                        name={
                          isFirst
                            ? 'location-sharp'
                            : isLast
                            ? 'ellipse-outline'
                            : 'location-sharp'
                        }
                        size={isFirst ? 22 : isLast ? 18 : 22}
                        color={isFirst ? 'green' : isLast ? '#888' : 'red'}
                      />
                    </View>
                    <Text style={styles.timelineStopName}>{stopName}</Text>
                  </View>
                </View>
              );
            })}
          </View>
        </View>
      );
    }

    // === 🌦️ TAB WEATHER / 🚧 TRAFFIC ===
    if (
      selectedCategory === 'Weather Info' ||
      selectedCategory === 'Traffic Alert'
    ) {
      if (isLoadingAdvice) {
        return (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size='large' color={theme.colors.mainColor} />
          </View>
        );
      }

      if (adviceError) {
        return <Text style={styles.errorText}>{adviceError}</Text>;
      }

      return (
        <View>
          {selectedCategory === 'Weather Info' ? (
            <>
              <Text style={styles.sectionTitle}>☀️ Thông tin thời tiết:</Text>
              <Text>{advice?.weather_advice}</Text>
            </>
          ) : (
            <>
              <Text style={styles.sectionTitle}>🚧 Cảnh báo giao thông:</Text>
              <Text>{advice?.traffic_alert}</Text>
            </>
          )}
        </View>
      );
    }

    return null;
  };

  // === Bộ chọn phương tiện ===
  const renderModeSelector = () => {
    const modes: {key: GeoapifyMode; icon: string; name: string}[] = [
      {key: 'drive', icon: 'car-sport', name: 'Ô tô'},
      {key: 'motorcycle', icon: 'flash', name: 'Xe máy'},
      {key: 'bicycle', icon: 'bicycle', name: 'Xe đạp'},
      {key: 'walk', icon: 'walk', name: 'Đi bộ'},
    ];

    return (
      <View style={styles.modeContainer}>
        {modes.map((mode) => {
          const isActive = selectedMode === mode.key;
          const isAiRecommended = aiRecommendedMode === mode.key;

          return (
            <TouchableOpacity
              key={mode.key}
              style={[
                styles.modeButton,
                isActive && styles.modeButtonActive,
                isAiRecommended && styles.modeButtonAiHighlight,
              ]}
              onPress={() => handleModeChange(mode.key)}
            >
              {isAiRecommended && (
                <Ionicons
                  name='star'
                  size={16}
                  color={isActive ? theme.colors.white : '#EAA000'}
                  style={{marginRight: 4}}
                />
              )}
              <Ionicons
                name={mode.icon as any}
                size={20}
                color={isActive ? theme.colors.white : theme.colors.mainColor}
              />
              <Text
                style={[styles.modeText, isActive && styles.modeTextActive]}
              >
                {mode.name}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    );
  };

  // === Bottom Sheet content ===
  const renderSheetContent = () => (
    <BottomSheetScrollView contentContainerStyle={styles.sheetContent}>
      {renderCategoryTabs()}
      {renderSelectedCategoryContent()}
    </BottomSheetScrollView>
  );

  return (
    <components.SmartView>
      <components.Header title='Lộ trình của bạn' goBack={true} />
      <View style={styles.container}>
        <MapView ref={mapRef} provider={PROVIDER_GOOGLE} style={styles.map}>
          <Marker coordinate={origin} title={originName} pinColor='green' />
          {destinations.map((dest, i) => (
            <Marker
              key={i}
              coordinate={dest}
              title={destinationNames[i]}
              pinColor='red'
            />
          ))}
          {routeCoordinates.length > 0 && (
            <Polyline
              coordinates={routeCoordinates}
              strokeWidth={5}
              strokeColor={theme.colors.mainColor}
            />
          )}
        </MapView>

        <BottomSheet ref={bottomSheetRef} index={0} snapPoints={snapPoints}>
          {renderSheetContent()}
        </BottomSheet>
      </View>
    </components.SmartView>
  );
};

// === Styles ===
const styles = StyleSheet.create({
  container: {flex: 1},
  map: {...StyleSheet.absoluteFillObject},
  sheetContent: {paddingBottom: 40, padding: 16},
  tabContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 12,
  },
  tabButton: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 16,
    backgroundColor: '#eee',
  },
  tabActive: {backgroundColor: theme.colors.mainColor},
  tabText: {color: '#333', fontWeight: '600'},
  tabTextActive: {color: theme.colors.white},
  modeContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 12,
  },
  modeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 20,
    backgroundColor: '#f0f0f0',
  },
  modeButtonActive: {backgroundColor: theme.colors.mainColor},
  modeButtonAiHighlight: {
    borderColor: '#EAA000',
    borderWidth: 1.5,
  },
  modeText: {
    fontSize: 14,
    fontWeight: '600',
    color: theme.colors.mainColor,
    marginLeft: 6,
  },
  legContainer: {
    marginBottom: 15,
    backgroundColor: '#f9f9f9',
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: '#ddd',
  },
  legTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 10,
  },
  stepContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 8,
    paddingLeft: 10, // Thụt lề để dễ đọc
  },
  stepIcon: {
    marginRight: 8,
    marginTop: 2,
  },
  stepText: {
    flex: 1,
    fontSize: 15,
    color: '#444',
    lineHeight: 20,
  },

  // === BỔ SUNG STYLES CHO PLANNING ===
  timelineContainer: {
    paddingLeft: 10,
    marginTop: 10,
  },
  timelineSegment: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    minHeight: 30,
  },
  timelineIconContainer: {
    width: 30,
    alignItems: 'center',
    marginRight: 12,
    position: 'relative',
  },
  timelineDash: {
    width: 2,
    height: '100%',
    borderWidth: 1,
    borderColor: '#ccc',
    borderStyle: 'dashed',
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: '50%',
    marginLeft: -1,
    zIndex: -1,
  },
  timelineStopName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 10,
    flex: 1,
  },

  // === CHUNG CHO MỌI TAB ===
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginVertical: 10,
    color: '#222',
  },
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
  },
  errorText: {
    color: 'red',
    fontSize: 15,
    marginVertical: 8,
    textAlign: 'center',
  },
  modeTextActive: {color: theme.colors.white},
});

export default MapScreen;
