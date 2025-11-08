import React, {useState, useRef} from 'react';
import {
  View,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  Text,
  FlatList,
} from 'react-native';
import {Ionicons} from '@expo/vector-icons';

// 💡 DÁN API KEY CỦA BẠN VÀO ĐÂY
const GEOAPIFY_API_KEY = '042e5cf3c5dc4cedb559cb95b9c316b5';

// Kiểu dữ liệu cho một gợi ý
interface Suggestion {
  properties: {
    formatted: string;
  };
}

// Props (giữ nguyên)
type RouteInputProps = {
  onConfirm: (from: string, destinations: string[]) => void;
};

const RouteInput: React.FC<RouteInputProps> = ({onConfirm}) => {
  // State (giữ nguyên)
  const [fromText, setFromText] = React.useState('');
  const [destinations, setDestinations] = React.useState<string[]>(['']);

  // 💡 STATE MỚI
  // State cho danh sách gợi ý
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  // State để biết ô nào đang active (-1 = From, 0+ = Destination)
  const [activeInputIndex, setActiveInputIndex] = useState<number | null>(null);

  // 💡 DEBOUNCING
  // Dùng useRef để giữ ID của bộ đếm thời gian
  const debounceTimer = useRef<NodeJS.Timeout | null>(null);

  // 💡 HÀM GỌI API (đã được debounce)
  const fetchSuggestions = async (text: string, index: number) => {
    // Nếu text quá ngắn, không gọi API, xóa gợi ý
    if (text.length < 3) {
      setSuggestions([]);
      return;
    }

    // Đánh dấu ô này đang active
    setActiveInputIndex(index);

    try {
      // (Bạn có thể thêm các tham số như 'bias=proximity' để ưu tiên vị trí)
      const response = await fetch(
        `https://api.geoapify.com/v1/geocode/autocomplete?text=${encodeURIComponent(
          text,
        )}&apiKey=${GEOAPIFY_API_KEY}`,
      );
      const data = await response.json();

      if (data.features) {
        setSuggestions(data.features);
      }
    } catch (error) {
      console.error('Lỗi Autocomplete:', error);
    }
  };

  // 💡 HÀM DEBOUNCE
  // Hàm này sẽ được gọi mỗi khi gõ phím
  const onDebounceFetch = (text: string, index: number) => {
    // Xóa bộ đếm cũ nếu có
    if (debounceTimer.current) {
      clearTimeout(debounceTimer.current);
    }

    // Đặt bộ đếm mới. Chỉ gọi API sau 300ms người dùng ngừng gõ
    debounceTimer.current = setTimeout(() => {
      fetchSuggestions(text, index);
    }, 300);
  };

  // 💡 HÀM KHI CHỌN MỘT GỢI Ý
  const onSuggestionPress = (suggestion: Suggestion, index: number) => {
    const address = suggestion.properties.formatted;

    if (index === -1) {
      // -1 là ô "From"
      setFromText(address);
    } else {
      const newDestinations = [...destinations];
      newDestinations[index] = address;
      setDestinations(newDestinations);
    }

    // Xóa danh sách gợi ý
    setSuggestions([]);
    setActiveInputIndex(null);
  };

  // 💡 CẬP NHẬT CÁC HÀM NHẬP LIỆU
  const handleFromChange = (text: string) => {
    setFromText(text);
    onDebounceFetch(text, -1); // -1 là "From"
  };

  const handleDestinationChange = (text: string, index: number) => {
    const newDestinations = [...destinations];
    newDestinations[index] = text;
    setDestinations(newDestinations);
    onDebounceFetch(text, index); // index là điểm đến
  };

  // (Các hàm add/remove/swap giữ nguyên)
  const handleAddDestination = () => {
    setDestinations([...destinations, '']);
  };

  const handleRemoveDestination = (index: number) => {
    const newDestinations = destinations.filter((_, i) => i !== index);
    if (newDestinations.length === 0) {
      setDestinations(['']);
    } else {
      setDestinations(newDestinations);
    }
  };

  const handleSwap = () => {
    if (destinations.length > 0) {
      const firstDest = destinations[0];
      setFromText(firstDest);
      const newDests = [...destinations];
      newDests[0] = fromText;
      setDestinations(newDests);
    }
  };

  const handleConfirm = () => {
    onConfirm(fromText, destinations);
  };

  // 💡 HÀM RENDER MỘT GỢI Ý
  const renderSuggestion = ({item}: {item: Suggestion}, index: number) => (
    <TouchableOpacity
      style={styles.suggestionItem}
      onPress={() => onSuggestionPress(item, index)}
    >
      <Ionicons
        name='location-sharp'
        size={18}
        color='#555'
        style={styles.suggestionIcon}
      />
      <Text style={styles.suggestionText}>{item.properties.formatted}</Text>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <View style={styles.inputContainer}>
        {/* --- Ô NHẬP LIỆU 1: Your Location --- */}
        <View style={styles.inputRow}>
          <View style={[styles.dot, styles.startDot]} />
          <TextInput
            style={styles.input}
            placeholder='Your Location'
            placeholderTextColor='#888'
            value={fromText}
            onChangeText={handleFromChange} // Cập nhật
            onFocus={() => setActiveInputIndex(-1)} // Đánh dấu active
          />
        </View>
        {/* 💡 DANH SÁCH GỢI Ý CHO "FROM" */}
        {activeInputIndex === -1 && suggestions.length > 0 && (
          <FlatList
            data={suggestions}
            keyExtractor={(_, index) => `from-${index}`}
            renderItem={(props) => renderSuggestion(props, -1)}
            style={styles.suggestionsList}
            scrollEnabled={false} // 💡 THÊM DÒNG NÀY
          />
        )}

        <View style={styles.horizontalLine} />

        {/* --- DANH SÁCH ĐIỂM ĐẾN --- */}
        {destinations.map((destination, index) => (
          <View key={index}>
            <View style={styles.inputRow}>
              <View style={[styles.dot, styles.endDot]} />
              <TextInput
                style={styles.input}
                placeholder='Input Destination'
                placeholderTextColor='#888'
                value={destination}
                onChangeText={(text) => handleDestinationChange(text, index)} // Cập nhật
                onFocus={() => setActiveInputIndex(index)} // Đánh dấu active
              />
              {destinations.length > 1 && (
                <TouchableOpacity
                  onPress={() => handleRemoveDestination(index)}
                  style={styles.removeButton}
                >
                  <Ionicons name='close-circle' size={22} color='#ccc' />
                </TouchableOpacity>
              )}
            </View>
            {/* 💡 DANH SÁCH GỢI Ý CHO "DESTINATION" */}
            {activeInputIndex === index && suggestions.length > 0 && (
              <FlatList
                data={suggestions}
                keyExtractor={(_, idx) => `dest-${index}-${idx}`}
                renderItem={(props) => renderSuggestion(props, index)}
                style={styles.suggestionsList}
                scrollEnabled={false} // 💡 THÊM DÒNG NÀY
              />
            )}
          </View>
        ))}

        {/* --- NÚT THÊM ĐIỂM ĐẾN (+) --- */}
        <TouchableOpacity
          onPress={handleAddDestination}
          style={styles.addButton}
        >
          <Ionicons name='add' size={24} color='#00AEEF' />
          <Text style={styles.addButtonText}>Add destination</Text>
        </TouchableOpacity>
      </View>

      {/* CỘT NÚT BẤM (Giữ nguyên) */}
      <View style={styles.buttonColumn}>
        <TouchableOpacity
          onPress={handleSwap}
          style={[styles.baseButton, styles.swapButton]}
        >
          <Ionicons name='repeat' size={24} color='white' />
        </TouchableOpacity>
        <TouchableOpacity
          onPress={handleConfirm}
          style={[styles.baseButton, styles.checkButton]}
        >
          <Ionicons name='checkmark' size={28} color='white' />
        </TouchableOpacity>
      </View>
    </View>
  );
};

// 💡 BƯỚC 3: THÊM CÁC STYLES MỚI
const styles = StyleSheet.create({
  // ... (Tất cả các style cũ của bạn giữ nguyên)
  container: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginVertical: 10,
    // 💡 Thêm zIndex để danh sách gợi ý nổi lên trên (nếu cần)
    // zIndex: 1,
  },
  inputContainer: {
    flex: 1,
    backgroundColor: 'white',
    borderRadius: 15,
    paddingVertical: 10,
    elevation: 3,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowOffset: {width: 0, height: 2},
    shadowRadius: 5,
    marginRight: 10,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 5,
    paddingHorizontal: 15,
  },
  input: {
    flex: 1,
    fontSize: 16,
    paddingVertical: 8,
    color: '#333',
    marginLeft: 12,
  },
  horizontalLine: {
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    marginVertical: 5,
    marginHorizontal: 15,
  },
  dot: {width: 8, height: 8, borderRadius: 4},
  startDot: {backgroundColor: '#00AEEF'},
  endDot: {backgroundColor: '#888'},
  removeButton: {padding: 5, marginLeft: 5},
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 15,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    marginTop: 5,
  },
  addButtonText: {
    marginLeft: 12,
    fontSize: 16,
    color: '#00AEEF',
    fontWeight: '500',
  },
  buttonColumn: {
    flexDirection: 'column',
    alignItems: 'center',
  },
  baseButton: {
    width: 45,
    height: 45,
    borderRadius: 22.5,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowOffset: {width: 0, height: 2},
    shadowRadius: 4,
    marginTop: 5,
  },
  swapButton: {backgroundColor: '#00AEEF'},
  checkButton: {backgroundColor: '#4CAF50', marginTop: 10},

  // --- 💡 STYLES MỚI CHO AUTocomplete ---
  suggestionsList: {
    // Nằm bên trong thẻ trắng
    paddingHorizontal: 15,
    marginTop: -5, // Nối liền với input
    marginBottom: 5,
    maxHeight: 150, // Giới hạn chiều cao
  },
  suggestionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f5f5f5',
  },
  suggestionIcon: {
    marginRight: 10,
  },
  suggestionText: {
    fontSize: 15,
    color: '#333',
    flex: 1, // Cho phép text xuống dòng nếu quá dài
  },
});

export default RouteInput;
