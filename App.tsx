import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { RouteName } from './src/types';
import { LanguageProvider, useI18n } from './src/i18n';
import { StoreProvider, useStore } from './src/services/store';
import { colors } from './src/theme/colors';
import { Header } from './src/components/Header';
import { BottomNav } from './src/components/BottomNav';
import { SOSButton } from './src/components/SOSButton';
import { EmergencyModal } from './src/components/EmergencyModal';
import { HomeScreen } from './src/screens/HomeScreen';
import { FirstAidScreen } from './src/screens/FirstAidScreen';
import { HospitalsScreen } from './src/screens/HospitalsScreen';
import { HospitalDetailScreen } from './src/screens/HospitalDetailScreen';
import { SnakesScreen } from './src/screens/SnakesScreen';
import { SnakeIdentifyScreen } from './src/screens/SnakeIdentifyScreen';
import { RescueScreen } from './src/screens/RescueScreen';
import { SightingScreen } from './src/screens/SightingScreen';
import { UserAuthScreen } from './src/screens/UserAuthScreen';
import { StaffPortalScreen } from './src/screens/StaffPortalScreen';
import { AdminPortalScreen } from './src/screens/AdminPortalScreen';

const NagastraShell: React.FC = () => {
  const { t } = useI18n();
  const {
    isReady,
    activeUser,
    sessionRemovedNotice,
    biteTimerStart,
    startBiteTimer,
    refreshLocation,
    logEmergencyEvent,
  } = useStore();
  const [enteredAsGuest, setEnteredAsGuest] = useState(false);
  const [biteMode, setBiteMode] = useState(false);

  // Immediately bounce back to the Sign In screen if the user was deleted in Supabase
  useEffect(() => {
    if (sessionRemovedNotice) {
      setEnteredAsGuest(false);
      setRoute('home');
    }
  }, [sessionRemovedNotice]);
  const [route, setRoute] = useState<RouteName>('home');
  const [selectedHospitalId, setSelectedHospitalId] = useState<string>('hosp-sassoon');
  const [asvCategoryFilter, setAsvCategoryFilter] = useState<string | null>(null);

  const showAuthGate = !activeUser && !enteredAsGuest;

  const openHospitalsForCategory = (categoryId: string | null) => {
    setBiteMode(false);
    setAsvCategoryFilter(categoryId);
    setRoute('hospitals');
  };

  const handleBiteMe = () => {
    setEnteredAsGuest(true);
    setAsvCategoryFilter(null);
    setBiteMode(true);
    if (!biteTimerStart) startBiteTimer();
    logEmergencyEvent(false, null, 'Tapped "Bite Me" button — opened nearby hospitals.');
    refreshLocation().catch(() => {});
    setRoute('hospitals');
  };

  const getHeaderMeta = useCallback((): { title: string; subtitle?: string; showBack: boolean; backTo: RouteName } => {
    switch (route) {
      case 'hospitals':
        return { title: t.hospitalsTitle, showBack: true, backTo: 'home' };
      case 'hospital_detail':
        return { title: t.hospitalDetailsTitle, showBack: true, backTo: 'hospitals' };
      case 'first_aid':
        return { title: t.firstAidTitle, showBack: true, backTo: 'home' };
      case 'snakes':
        return { title: t.snakesTitle, showBack: true, backTo: 'home' };
      case 'snake_identify':
        return { title: t.identifyTitle, showBack: true, backTo: 'snakes' };
      case 'rescue':
        return { title: t.rescueTitle, showBack: true, backTo: 'home' };
      case 'sighting':
        return { title: t.sightingTitle, showBack: true, backTo: 'rescue' };
      case 'user_auth':
        return { title: t.userAccountTitle, showBack: true, backTo: 'home' };
      case 'staff_portal':
        return { title: t.staffTitle, showBack: true, backTo: 'home' };
      case 'admin_portal':
        return { title: t.adminTitle, showBack: true, backTo: 'home' };
      default:
        return { title: t.appName, subtitle: t.tagline, showBack: false, backTo: 'home' };
    }
  }, [route, t]);

  const header = getHeaderMeta();

  // Native Android hardware back button support
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (showAuthGate) {
        return false;
      }
      if (route !== 'home') {
        setRoute(header.backTo);
        return true;
      }
      return false;
    });
    return () => subscription.remove();
  }, [showAuthGate, route, header.backTo]);

  // Brief splash while hydrating saved session offline (prevents login flicker)
  if (!isReady) {
    return (
      <SafeAreaView style={styles.splashSafe} edges={['top', 'bottom', 'left', 'right']}>
        <StatusBar style="light" />
        <Ionicons name="shield-checkmark" size={56} color={colors.tealSoft} />
        <Text style={styles.splashTitle}>{t.appName}</Text>
        <ActivityIndicator size="small" color={colors.white} style={{ marginTop: 18 }} />
      </SafeAreaView>
    );
  }

  // First-launch Sign In / Create Account screen (SOS 112 stays accessible!)
  if (showAuthGate) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom', 'left', 'right']}>
        <StatusBar style="light" />
        <View style={styles.frame}>
          <Header
            title={t.appName}
            subtitle={t.tagline}
            showBack={false}
          />
          <View style={styles.content}>
            <UserAuthScreen
              onContinueGuest={() => {
                setEnteredAsGuest(true);
                setRoute('home');
              }}
              onAuthSuccess={() => {
                setEnteredAsGuest(false);
                setRoute('home');
              }}
            />
          </View>
          <SOSButton hasBottomNav={false} />
          <EmergencyModal
            onGoToHospitals={() => {
              setEnteredAsGuest(true);
              setAsvCategoryFilter(null);
              setRoute('hospitals');
            }}
            onGoToFirstAid={() => {
              setEnteredAsGuest(true);
              setRoute('first_aid');
            }}
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <StatusBar style="light" />
      <View style={styles.frame}>
        <Header
          title={header.title}
          subtitle={header.subtitle}
          showBack={header.showBack}
          onBack={() => setRoute(header.backTo)}
          onOpenAccount={() => setRoute('user_auth')}
        />

        <View style={styles.content}>
          {route === 'home' ? (
            <HomeScreen onNavigate={(r) => setRoute(r)} onBiteMe={handleBiteMe} />
          ) : null}
          {route === 'hospitals' ? (
            <HospitalsScreen
              biteMode={biteMode}
              onExitBiteMode={() => setBiteMode(false)}
              initialCategoryFilter={asvCategoryFilter}
              onClearCategoryFilter={() => setAsvCategoryFilter(null)}
              onSelectHospital={(id) => {
                setSelectedHospitalId(id);
                setRoute('hospital_detail');
              }}
            />
          ) : null}
          {route === 'hospital_detail' ? (
            <HospitalDetailScreen hospitalId={selectedHospitalId} />
          ) : null}
          {route === 'first_aid' ? <FirstAidScreen /> : null}
          {route === 'snakes' ? (
            <SnakesScreen
              onOpenIdentify={() => setRoute('snake_identify')}
              onFindHospitalsForCategory={openHospitalsForCategory}
            />
          ) : null}
          {route === 'snake_identify' ? (
            <SnakeIdentifyScreen onFindHospitalsForCategory={openHospitalsForCategory} />
          ) : null}
          {route === 'rescue' ? (
            <RescueScreen onOpenSighting={() => setRoute('sighting')} />
          ) : null}
          {route === 'sighting' ? <SightingScreen /> : null}
          {route === 'user_auth' ? (
            <UserAuthScreen
              onContinueGuest={() => setRoute('home')}
              onAuthSuccess={() => setRoute('home')}
              onSignedOut={() => {
                setEnteredAsGuest(false);
                setRoute('home');
              }}
            />
          ) : null}
          {route === 'staff_portal' ? <StaffPortalScreen /> : null}
          {route === 'admin_portal' ? <AdminPortalScreen /> : null}
        </View>

        {/* Persistent Quick-Access SOS button visible on EVERY screen */}
        <SOSButton />

        <BottomNav activeRoute={route} onNavigate={(r) => setRoute(r)} />

        <EmergencyModal
          onGoToHospitals={() => {
            setAsvCategoryFilter(null);
            setRoute('hospitals');
          }}
          onGoToFirstAid={() => setRoute('first_aid')}
        />
      </View>
    </SafeAreaView>
  );
};

export default function App() {
  return (
    <SafeAreaProvider>
      <LanguageProvider>
        <StoreProvider>
          <NagastraShell />
        </StoreProvider>
      </LanguageProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.navy,
  },
  splashSafe: {
    flex: 1,
    backgroundColor: colors.navy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  splashTitle: {
    color: colors.white,
    fontSize: 26,
    fontWeight: '900',
    letterSpacing: 1,
    marginTop: 12,
  },
  frame: {
    flex: 1,
    backgroundColor: colors.bg,
    position: 'relative',
  },
  content: {
    flex: 1,
  },
});
