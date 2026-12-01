import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Marker } from 'react-native-maps';
import { ReportMapMarker } from '../types/location';

interface CustomMapMarkerProps {
  marker: ReportMapMarker;
  onPress?: (marker: ReportMapMarker) => void;
}

const getMarkerColor = (category: string): string => {
  switch (category) {
    case 'flood':
      return '#2563EB';
    case 'landslide':
      return '#92400E';
    case 'road_damage':
      return '#DC2626';
    case 'public_facility':
      return '#7C3AED';
    default:
      return '#64748B';
  }
};

const getMarkerLabel = (category: string): string => {
  switch (category) {
    case 'flood':
      return 'B';
    case 'landslide':
      return 'L';
    case 'road_damage':
      return 'J';
    case 'public_facility':
      return 'F';
    default:
      return '?';
  }
};

export const CustomMapMarker: React.FC<CustomMapMarkerProps> = ({
  marker,
  onPress,
}) => {
  const [tracksViewChanges, setTracksViewChanges] = useState(true);
  const color = getMarkerColor(marker.category);

  useEffect(() => {
    setTracksViewChanges(true);
    const timer = setTimeout(() => {
      setTracksViewChanges(false);
    }, 500);

    return () => clearTimeout(timer);
  }, [
    marker.category,
    marker.title,
    marker.coordinate?.latitude,
    marker.coordinate?.longitude,
  ]);

  const isValidCoordinate =
    typeof marker.coordinate?.latitude === 'number' &&
    Number.isFinite(marker.coordinate.latitude) &&
    typeof marker.coordinate?.longitude === 'number' &&
    Number.isFinite(marker.coordinate.longitude);

  if (!isValidCoordinate) {
    return null;
  }

  return (
    <Marker
      coordinate={marker.coordinate}
      title={marker.title}
      description={marker.description}
      tracksViewChanges={tracksViewChanges}
      zIndex={10}
      onPress={() => onPress?.(marker)}
    >
      <View
        collapsable={false}
        style={[styles.marker, { backgroundColor: color }]}
      >
        <Text style={styles.markerText}>
          {getMarkerLabel(marker.category)}
        </Text>
      </View>
    </Marker>
  );
};

const styles = StyleSheet.create({
  marker: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3,
  },
  markerText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: 'bold',
  },
});