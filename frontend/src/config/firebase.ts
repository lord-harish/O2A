import { initializeApp } from 'firebase/app';
import { getAnalytics, isSupported, type Analytics } from 'firebase/analytics';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyDjE68rriYf37l4naesVT-YVmEJnDK-auA',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'o2a-f25ff.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'o2a-f25ff',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'o2a-f25ff.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '367020202584',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:367020202584:web:a130fbff2f0f2b1da2c82d',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || 'G-MVBG1V82LZ',
};

export const firebaseApp = initializeApp(firebaseConfig);
export const firebaseAuth = getAuth(firebaseApp);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

let analyticsInstance: Analytics | null = null;
isSupported()
  .then((supported) => {
    if (supported) {
      analyticsInstance = getAnalytics(firebaseApp);
    }
  })
  .catch(() => {
    analyticsInstance = null;
  });

export function getFirebaseAnalytics(): Analytics | null {
  return analyticsInstance;
}
