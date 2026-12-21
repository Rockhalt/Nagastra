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
  const [visitedTabs, setVisitedTabs] = useState<Record<string, boolean>>({ home: true });
  const [selectedHospitalId, setSelectedHospitalId] = useState<string>('hosp-sassoon');
  const [asvCategoryFilter, setAsvCategoryFilter] = useState<string | null>(null);

  const navigate = useCallback((next: RouteName) => {
    if (
      next === 'home' ||
      next === 'hospitals' ||
      next === 'first_aid' ||
      next === 'snakes' ||
      next === 'rescue'
    ) {
      setVisitedTabs((prev) => (prev[next] ? prev : { ...prev, [next]: true }));
    }
    setRoute(next);
  }, []);

  const showAuthGate = !activeUser && !enteredAsGuest;

  const openHospitalsForCategory = useCallback(
    (categoryId: string | null) => {
      setBiteMode(false);
      setAsvCategoryFilter(categoryId);
      navigate('hospitals');
    },
    [navigate]
  );

  const handleBiteMe = useCallback(() => {
    setEnteredAsGuest(true);
    setAsvCategoryFilter(null);
    setBiteMode(true);
    if (!biteTimerStart) startBiteTimer();
    logEmergencyEvent(false, null, 'Tapped "Bite Me" button — opened nearby hospitals.');
    refreshLocation().catch(() => {});
    navigate('hospitals');
  }, [biteTimerStart, startBiteTimer, logEmergencyEvent, refreshLocation, navigate]);

  const handleSelectHospital = useCallback((id: string) => {
    setSelectedHospitalId(id);
    setRoute('hospital_detail');
  }, []);

  const handleExitBiteMode = useCallback(() => setBiteMode(false), []);
  const handleClearCategoryFilter = useCallback(() => setAsvCategoryFilter(null), []);
  const handleOpenAccount = useCallback(() => setRoute('user_auth'), []);
  const handleOpenIdentify = useCallback(() => setRoute('snake_identify'), []);
  const handleOpenSighting = useCallback(() => setRoute('sighting'), []);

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
          onBack={() => navigate(header.backTo)}
          onOpenAccount={handleOpenAccount}
        />

        <View style={styles.content}>
          {/* Keep primary tabs warm after first visit so tab switches are instant (<5ms) */}
          <View style={[styles.tabPane, route !== 'home' && styles.tabPaneHidden]}>
            <HomeScreen onNavigate={navigate} onBiteMe={handleBiteMe} />
          </View>
          {visitedTabs.hospitals ? (
            <View style={[styles.tabPane, route !== 'hospitals' && styles.tabPaneHidden]}>
              <HospitalsScreen
                biteMode={biteMode}
                onExitBiteMode={handleExitBiteMode}
                initialCategoryFilter={asvCategoryFilter}
                onClearCategoryFilter={handleClearCategoryFilter}
                onSelectHospital={handleSelectHospital}
              />
            </View>
          ) : null}
          {visitedTabs.first_aid ? (
            <View style={[styles.tabPane, route !== 'first_aid' && styles.tabPaneHidden]}>
              <FirstAidScreen />
            </View>
          ) : null}
          {visitedTabs.snakes ? (
            <View style={[styles.tabPane, route !== 'snakes' && styles.tabPaneHidden]}>
              <SnakesScreen
                onOpenIdentify={handleOpenIdentify}
                onFindHospitalsForCategory={openHospitalsForCategory}
              />
            </View>
          ) : null}
          {visitedTabs.rescue ? (
            <View style={[styles.tabPane, route !== 'rescue' && styles.tabPaneHidden]}>
              <RescueScreen onOpenSighting={handleOpenSighting} />
            </View>
          ) : null}

          {route === 'hospital_detail' ? (
            <HospitalDetailScreen hospitalId={selectedHospitalId} />
          ) : null}
          {route === 'snake_identify' ? (
            <SnakeIdentifyScreen onFindHospitalsForCategory={openHospitalsForCategory} />
          ) : null}
          {route === 'sighting' ? <SightingScreen /> : null}
          {route === 'user_auth' ? (
            <UserAuthScreen
              onContinueGuest={() => navigate('home')}
              onAuthSuccess={() => navigate('home')}
              onSignedOut={() => {
                setEnteredAsGuest(false);
                navigate('home');
              }}
            />
          ) : null}
          {route === 'staff_portal' ? <StaffPortalScreen /> : null}
          {route === 'admin_portal' ? <AdminPortalScreen /> : null}
        </View>

        {/* Persistent Quick-Access SOS button visible on EVERY screen */}
        <SOSButton />

        <BottomNav activeRoute={route} onNavigate={navigate} />

        <EmergencyModal
          onGoToHospitals={() => {
            setAsvCategoryFilter(null);
            navigate('hospitals');
          }}
          onGoToFirstAid={() => navigate('first_aid')}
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
  tabPane: {
    flex: 1,
  },
  tabPaneHidden: {
    display: 'none',
  },
});
