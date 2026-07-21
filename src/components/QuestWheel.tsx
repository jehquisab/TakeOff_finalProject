import React, { useRef, useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Animated,
  Dimensions,
  StyleSheet,
} from 'react-native';
import Svg, { G, Path, Text as SvgText } from 'react-native-svg';

const { width } = Dimensions.get('window');

interface Quest {
  id: string;
  title: string;
  description: string;
  points: number;
  difficulty: 'easy' | 'medium' | 'hard';
  category: string;
  color?: string;
}

interface QuestWheelProps {
  quests: Quest[];
  onQuestSelected: (quest: Quest) => void;
  isSpinning: boolean;
  size?: number;
}

const QuestWheel: React.FC<QuestWheelProps> = ({
  quests,
  onQuestSelected,
  isSpinning,
  size = Math.min(width * 0.8, 400)
}) => {
  const spinValue = useRef(new Animated.Value(0)).current;
  const [currentRotation, setCurrentRotation] = useState(0);
  
  const radius = size / 2 - 10;
  const center = size / 2;

  // Generate colors if not provided
  const questsWithColors = quests.map((quest, index) => ({
    ...quest,
    color: quest.color
  }));

  // Function to determine which segment the pointer is on
const getSelectedSegmentIndex = (rotationDegrees: number): number => {
  const normalizedRotation = ((rotationDegrees % 360) + 360) % 360;
  const segmentSize = 360 / questsWithColors.length;

  const pointerPosition = (360 - normalizedRotation  + 360) % 360;

  const segmentIndex = Math.floor(pointerPosition / segmentSize/ 2) % questsWithColors.length;
  return segmentIndex;
};


  const createWheelSegments = () => {
    if (questsWithColors.length === 0) return [];
    
    const anglePerSegment = (2 * Math.PI) / questsWithColors.length;
    
    return questsWithColors.map((quest, index) => {
      const startAngle = index * anglePerSegment;
      const endAngle = (index + 1) * anglePerSegment;
      
      // Calculate path for segment
      const x1 = center + radius * Math.cos(startAngle);
      const y1 = center + radius * Math.sin(startAngle);
      const x2 = center + radius * Math.cos(endAngle);
      const y2 = center + radius * Math.sin(endAngle);
      
      const largeArcFlag = anglePerSegment > Math.PI ? 1 : 0;
      
      const pathData = [
        `M ${center} ${center}`,
        `L ${x1} ${y1}`,
        `A ${radius} ${radius} 0 ${largeArcFlag} 1 ${x2} ${y2}`,
        'Z'
      ].join(' ');
      
      // Calculate text position
      const textAngle = startAngle + anglePerSegment / 2;
      const textRadius = radius * 0.6;
      const textX = center + textRadius * Math.cos(textAngle);
      const textY = center + textRadius * Math.sin(textAngle);
      
      return {
        pathData,
        color: quest.color,
        textX,
        textY,
        textAngle: textAngle * (180 / Math.PI),
        quest,
        index
      };
    });
  };

  const spin = () => {
    if (isSpinning || questsWithColors.length === 0) return;

    // Generate a random rotation between 1440° (4 full spins) and 2160° (6 full spins)
    const minSpins = 4;
    const maxSpins = 6;
    const randomSpins = minSpins + Math.random() * (maxSpins - minSpins);
    const randomRotation = randomSpins * 360;
    
    // Add some random variation for the final position
    const randomFinalPosition = Math.random() * 360;
    const totalRotation = currentRotation + randomRotation + randomFinalPosition;
      // Determine which quest the wheel landed on
      const finalRotation = ((totalRotation % 360) + 360) % 360;
const selectedIndex = getSelectedSegmentIndex(finalRotation);

    console.log(`Starting spin: current rotation = ${currentRotation}°, total rotation = ${totalRotation}°`);
    
    spinValue.setValue(currentRotation);
    
    Animated.timing(spinValue, {
      toValue: totalRotation,
      duration: 3000,
      useNativeDriver: true,
    }).start(() => {
      // Update current rotation for next spin
      setCurrentRotation(finalRotation);
      
    

      const selectedQuest = questsWithColors[selectedIndex];
      
      console.log(`Spin completed: final rotation = ${totalRotation}°, selected segment = ${selectedIndex}, quest = ${selectedQuest.title}`);
      
      onQuestSelected(selectedQuest);
    });
  };

  const segments = createWheelSegments();

  const spinInterpolation = spinValue.interpolate({
    inputRange: [0, 360],
    outputRange: ['0deg', '360deg'],
  });

  if (questsWithColors.length === 0) {
    return (
      <View style={[styles.wheelContainer, { width: size, height: size }]}>
        <View style={styles.emptyWheel}>
          <Text style={styles.emptyWheelText}>No quests available</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.wheelContainer}>
      {/* Wheel SVG */}
      <Animated.View
        style={[
          styles.wheel,
          {
            width: size,
            height: size,
            transform: [{ rotate: spinInterpolation }],
          },
        ]}
      >
        <Svg width={size} height={size} style={styles.svg}>
          <G>
            {segments.map((segment, index) => (
              <G key={index}>
                <Path
                  d={segment.pathData}
                  fill={segment.color}
                  stroke="#fff"
                  strokeWidth={2}
                />
                <SvgText
                  x={segment.textX}
                  y={segment.textY}
                  fontSize={12}
                  fill="white"
                  fontWeight="bold"
                  textAnchor="middle"
                  alignmentBaseline="middle"
                >
                  {segment.quest.title.length > 20 
                    ? segment.quest.title.substring(0, 12) + '...' 
                    : segment.quest.title}
                </SvgText>
              </G>
            ))}
          </G>
        </Svg>
      </Animated.View>

      {/* Center circle and pointer */}
      <View style={styles.centerCircle}>
      </View>
      
      {/* Pointer - This is what determines the selected quest */}
      <View style={styles.pointer} />
      
      {/* Spin button */}
      <TouchableOpacity
        style={[styles.spinButton, isSpinning && styles.spinButtonDisabled]}
        onPress={spin}
        disabled={isSpinning}
        activeOpacity={0.8}
      >
        <Text style={styles.spinButtonText}>
          {isSpinning ? 'Spinning...' : 'SPIN WHEEL'}
        </Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  wheelContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 20,
  },
  wheel: {
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 4.65,
    elevation: 8,
  },
  svg: {
    borderRadius: 1000, 
  },
  centerCircle: {
    position: 'absolute',
    width: 30,
    height: 30,
    marginTop: -75,
    borderRadius: 25,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
  },
  centerText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#333',
  },
  pointer: {
    position: 'absolute',
    top: -3,
    width: 0,
    height: 0,
    borderLeftWidth: 15,
    borderRightWidth: 15,
    borderTopWidth: 30,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: '#FF4444',
   
  },
  emptyWheel: {
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#ddd',
  },
  emptyWheelText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    fontFamily: 'Montserrat-Medium',
  },
  spinButton: {
    marginTop: 20,
    backgroundColor: '#4ECDC4',
    paddingHorizontal: 30,
    paddingVertical: 15,
    borderRadius: 25,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  spinButtonDisabled: {
    backgroundColor: '#ccc',
    elevation: 0,
    shadowOpacity: 0,
  },
  spinButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
    textAlign: 'center',
  },
});

export default QuestWheel;