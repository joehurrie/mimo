# Voice assistant prototype (Android)

    npx create-expo-app@latest va --template blank-typescript
    cd va
    npx expo install expo-speech-recognition expo-speech expo-contacts expo-calendar expo-secure-store expo-dev-client

1. Copy App.tsx and src/ into the project.
2. Add to "plugins" in app.json:

       ["expo-speech-recognition", {
         "androidSpeechServicePackages": ["com.google.android.googlequicksearchbox"]
       }]

3. Run on a real phone: `npx expo run:android` (Expo Go will not work).

Try: "Text Amina I'm running late", "Call 0700 000000", "Lunch with Sam tomorrow at 1".

For personal testing only. A public release needs a backend proxy instead of a key on the phone,
and a review of Google Play's contacts permission policy.
