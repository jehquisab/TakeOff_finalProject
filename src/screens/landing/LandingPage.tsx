import React, { useState } from 'react';
import { View, Text, StyleSheet, Image, Dimensions } from 'react-native';
import { ScrollView } from 'react-native-gesture-handler';
import { BulletItemProps, LandingPageNavigationProp} from '../../types/types';
import Colours from '../../constants/colours'; 
import {Images} from '../../../assets';
import CustomButton from '../../components/CustomButton';

const {width} = Dimensions.get('window');

const LandingPage: React.FC <LandingPageNavigationProp>= ({ navigation }) => {
  const [currentIndex, setCurrentIndex] = useState(0);

  const BulletItem = ({ emoji, text }: BulletItemProps) => (
    <View style={styles.bulletRow}>
      <Text style={styles.bulletIcon}>{emoji}</Text>
      <Text style={styles.bulletText}>
        {typeof text === 'string' ? text : text}
        </Text>
    </View>
);

  return (
    <View style={{flex:1, backgroundColor:'#fff'}}>
      <View style={styles.imageContainer}>
      <Image 
        source={Images.Welcome} 
        style={{ width: '100%', height: '100%'}} 
        resizeMode="cover"
      />
      </View>
      <View style={styles.bottomSection}>
        <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContainer}
        onScroll={e => {
          const index = Math.round(e.nativeEvent.contentOffset.x / width);
          setCurrentIndex(index);
        }}
        scrollEventThrottle={16} 
        >
          {/* slide 1 */}
          <View style={styles.slide}>
            <Text style={styles.heading}>
              Get Ready to {''} <Text style={styles.takeoffText}>TakeOff! ✈️</Text>
            </Text>
            <Text style={styles.subtext}>It's time for a new adventure, don'tcha think?</Text>
            <Text style={{
              fontFamily: 'Montserrat-MediumItalic',
              fontSize: 16,
              marginTop: 20,
              textAlign: 'left',
              color:'#e9801eff'
            }}>Because we definitely do.</Text>
          </View>

            {/* Slide 2 */}
          <View style={styles.slide}>
            <Text style={styles.heading}>
              Why {''}<Text style={styles.takeoffText}>TakeOff?</Text>
            </Text>
            
            <BulletItem
              emoji="🗺️"
              text={
                <>
                  Easy, stress-free trip planning with{' '}
                  <Text style= {{fontFamily: 'Montserrat-MediumItalic', color: '#e9801eff'}}> 
                    AI-assisted itineraries
                  </Text>
                  .
                  </>
              }
              />
            <BulletItem
              emoji="👥"
              text={
                <>
                  Meet people just like you in{' '}
                  <Text style= {{fontFamily: 'Montserrat-MediumItalic', color: '#e9801eff'}}> 
                    Communities
                  </Text>
                  .
                  </>
              }
              />
            <BulletItem
              emoji="🛡️"
              text={
                <>
                Safer trips at your fingertips with{' '}
                  <Text style= {{fontFamily: 'Montserrat-MediumItalic', color: '#e9801eff'}}> 
                    Safety Insights
                  </Text>
                  .
                  </>
              }
              />  
          </View>
          </ScrollView>
      
      </View>
      <View style ={styles.footerRow}>
        <View style={styles.dotsContainer}>
          {[0, 1].map((_, index) => (
            <View
              key={index}
              style={[
                styles.dot,
                currentIndex === index && styles.activeDot,
              ]}
            />
          ))}
            <CustomButton
            label="Get Started"
            onPress={() => navigation.navigate('Login')}
            style ={{
              width: 250, 
              marginTop: -20,
              marginLeft: 82
            }}
            />
          </View>
        </View>
    </View>
  );
    };

export default LandingPage;

const styles = StyleSheet.create({
  slide: { 
    width,
    padding:22,
    paddingVertical:10
  },
  bottomSection: {
    marginTop: -50,
    backgroundColor: '#fff',
    borderTopLeftRadius: 40,
    borderTopRightRadius: 40,
  },
  imageContainer:{
    height: 600, 
    width: '100%',
    overflow:'hidden'
  },
  heading: { 
    fontSize: 45, 
    fontFamily: "Montserrat-Bold",
    marginBottom: 20, 
    textAlign: 'left' 
  },
  subtext:{
    fontFamily: 'Montserrat-Regular',
    fontSize: 16,
    marginTop: 2,
    textAlign: 'left'
  },
  takeoffText: { 
    color: Colours.accent, 
    fontFamily: 'LeckerliOne-Regular', 
  },
  scrollContainer: {
    alignItems: 'center',
  },

  dotsContainer: {
    flexDirection: 'row',
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 4,
    backgroundColor: '#ccc',
    marginHorizontal: 6,
  },
  activeDot: {
    backgroundColor: '#e9801eff',
    width: 8,
    height: 8,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingVertical: 40,
    backgroundColor: '#fff',
},
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 0,
  },

  bulletIcon: {
    fontSize: 18,
    marginRight: 8,
    lineHeight: 22,
  },

  bulletText: {
    fontSize: 16,
    fontFamily: 'Montserrat-Regular',
    color: '#333',
    lineHeight: 24,
    flex: 1,
  },
});
