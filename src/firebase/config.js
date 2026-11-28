// src/firebase/config.js
import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

const firebaseConfig = {
    apiKey: "AIzaSyCBrKgPixfZQaJ37e69vHd19qa6T9zAhAE",
    authDomain: "manwhabd.firebaseapp.com",
    projectId: "manwhabd",
    storageBucket: "manwhabd.firebasestorage.app",
    messagingSenderId: "79680363484",
    appId: "1:79680363484:web:77c2ccb15e43ac9dc20d19",
    measurementId: "G-17ERSDX37R"
  };

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const storage = getStorage(app);

export { db, storage };