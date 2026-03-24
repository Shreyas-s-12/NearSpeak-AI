// Firebase configuration for NearSpeak
// Import the functions you need from the SDKs you need

import { initializeApp } from "firebase/app";
import { 
  getAuth, 
  signInWithPopup, 
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "firebase/auth";
import { 
  getFirestore,
  collection,
  doc,
  setDoc,
  getDoc,
  serverTimestamp
} from "firebase/firestore";

// Your web app's Firebase configuration
// Using the configuration you provided
const firebaseConfig = {
  apiKey: "AIzaSyC3UnLwQTqAcjUrxiqYj7E-edYR2jGuUbY",
  authDomain: "nearspeak-e1e67.firebaseapp.com",
  projectId: "nearspeak-e1e67",
  storageBucket: "nearspeak-e1e67.firebasestorage.app",
  messagingSenderId: "535817910144",
  appId: "1:535817910144:web:1f2ebf519a40784ef87365",
  measurementId: "G-KSDSNFVEJ9"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize services
export const auth = getAuth(app);
export const db = getFirestore(app);

// Google Auth Provider
const googleProvider = new GoogleAuthProvider();

// Auth functions
export const signInWithGoogle = async (role) => {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    const user = result.user;
    
    // Store user info in Firestore
    await setDoc(doc(db, "users", user.uid), {
      uid: user.uid,
      email: user.email,
      displayName: user.displayName,
      photoURL: user.photoURL,
      role: role, // 'patient' or 'guardian'
      createdAt: serverTimestamp(),
      lastLogin: serverTimestamp()
    }, { merge: true });
    
    return { success: true, user };
  } catch (error) {
    console.error("Google sign-in error:", error);
    return { success: false, error: error.message };
  }
};

export const signInWithEmail = async (email, password, role) => {
  try {
    const result = await signInWithEmailAndPassword(auth, email, password);
    const user = result.user;
    
    // Update last login
    await setDoc(doc(db, "users", user.uid), {
      lastLogin: serverTimestamp(),
      role: role
    }, { merge: true });
    
    return { success: true, user };
  } catch (error) {
    console.error("Email sign-in error:", error);
    return { success: false, error: error.message };
  }
};

export const signUpWithEmail = async (email, password, role, displayName) => {
  try {
    const result = await createUserWithEmailAndPassword(auth, email, password);
    const user = result.user;
    
    // Create user document in Firestore
    await setDoc(doc(db, "users", user.uid), {
      uid: user.uid,
      email: user.email,
      displayName: displayName || email.split('@')[0],
      role: role,
      createdAt: serverTimestamp(),
      lastLogin: serverTimestamp()
    });
    
    return { success: true, user };
  } catch (error) {
    console.error("Email sign-up error:", error);
    return { success: false, error: error.message };
  }
};

export const signOutUser = async () => {
  try {
    await signOut(auth);
    return { success: true };
  } catch (error) {
    console.error("Sign-out error:", error);
    return { success: false, error: error.message };
  }
};

export const onAuthChange = (callback) => {
  return onAuthStateChanged(auth, callback);
};

export const getUserData = async (uid) => {
  try {
    const userDoc = await getDoc(doc(db, "users", uid));
    if (userDoc.exists()) {
      return userDoc.data();
    }
    return null;
  } catch (error) {
    console.error("Get user data error:", error);
    return null;
  }
};

export default app;