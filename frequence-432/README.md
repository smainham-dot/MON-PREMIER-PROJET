# Fréquence 432

Application Android et iOS (Expo, TypeScript) qui convertit des fichiers audio de 440 Hz vers 432 Hz, ou toute autre référence entre 300 et 600 Hz. Le traitement se fait sur l'appareil, sans serveur ni connexion.

> **Expo Go ne suffit pas.** FFmpeg est un module natif : il faut un **Development Build** (`expo-dev-client`). Ouverte dans Expo Go, l'app affiche un écran qui l'explique.

## Installation

Prérequis : Node 22.18 ou plus récent, puis JDK 17 et Android Studio (SDK et NDK) pour Android, ou Xcode et CocoaPods sur un Mac pour iOS.

```bash
cd frequence-432
npm install
npx expo install --check        # vérifie les versions pour ce SDK Expo

npx expo prebuild --clean       # génère android/ et ios/
npx expo run:android --device   # compile, installe et lance
npx expo run:ios --device       # sur un Mac
```

Ensuite, `npm start` suffit tant qu'aucune dépendance native ne change.

Sans Mac ni Android Studio, compilez dans le cloud (compte Expo requis) :

```bash
npx eas-cli@latest login
npx eas-cli@latest build --profile development --platform android
npx eas-cli@latest build --profile development --platform ios
```

La **première compilation** télécharge le moteur FFmpeg depuis GitHub (43 Mo pour Android, 65 Mo pour iOS). L'app installée n'a plus besoin d'Internet.

Pour repartir d'un projet vierge, les dépendances s'ajoutent ainsi :

```bash
npx expo install expo-dev-client expo-audio expo-document-picker expo-file-system \
  expo-media-library expo-sharing expo-keep-awake expo-build-properties \
  expo-status-bar expo-system-ui react-native-safe-area-context
npm install ffmpeg-kit-extended@1.0.3
```

## Moteur audio

`ffmpeg-kit-react-native` est abandonné et ses binaires ont été retirés. L'app utilise [`ffmpeg-kit-extended`](https://github.com/akashskypatel/ffmpeg-kit-extended), un TurboModule récent basé sur FFmpeg 9. `ffmpeg-kit-extended.config.json` sélectionne son bundle « audio » sous licence LGPL. Il impose Android 8 (API 26) au minimum et n'existe pas pour les émulateurs `x86` 32 bits ni pour les simulateurs iOS des Mac Intel.

| Mode | Filtres (source à 44,1 kHz) | Durée |
| --- | --- | --- |
| Naturel | `asetrate=43298, aresample=44100` (soxr) | +1,85 % |
| Tempo préservé | `asetrate=43298, aresample=44100, atempo=1.0185…` | inchangée |

- **Rapport** : 432 / 440 = 0,98181818, soit −31,77 cents. Le tempo baisse de 1,82 %, donc la durée augmente de 1,85 %.
- **Arrondi** : `asetrate` n'accepte que des entiers. L'erreur reste sous 0,025 cent, et `atempo` est calculé à partir du taux arrondi pour que la durée tombe juste.
- **Pas de Rubberband** : mesuré à environ 0,5 cent d'erreur contre 0,03 pour `atempo`, et il placerait l'app sous licence GPL.
- **Ordre des filtres** : gardez `atempo` après le rééchantillonnage. L'inverse bloque FFmpeg 6.

## Où vont les fichiers

- **Android** : `Musique/432 Hz`, via MediaStore. Aucune permission n'est demandée depuis Android 11.
- **iOS** : app Fichiers, `Sur mon iPhone › Fréquence 432 › 432 Hz`. La photothèque iOS n'accepte pas l'audio.
- **Temporaires** : supprimés quand on retire un fichier de la liste ou qu'on annule, et l'ancienne version est effacée après une reconversion. Le reste est purgé au lancement suivant, car un système mobile peut fermer l'app sans prévenir. La copie de travail reste en cache tant que le fichier est dans la liste, pour l'écoute A/B et le partage.

## Limites connues

- Gardez l'app au premier plan pendant une conversion : iOS suspend le traitement en arrière-plan. L'écran reste allumé.
- L'app suppose que la source est bien accordée à 440 Hz, elle ne détecte pas l'accordage.
- MP3 et M4A sortent en stéréo, à 48 kHz au plus. Le WAV garde les canaux et le taux d'origine.

## Structure

```
App.tsx                      Détection d'Expo Go
src/
  screens/HomeScreen.tsx     Écran principal
  components/                Fréquences, liste, lecteur A/B, détails, barre d'action
  hooks/useConversionQueue   Import, analyse, conversion par lot, annulation
  hooks/useABPlayer          Bascule sans coupure entre deux lecteurs
  services/audioConverter    Seul accès au module natif FFmpeg
  services/ffmpegCommand     Construction des commandes (fonctions pures)
  services/pitchMath         Rapports, cents, durées
  services/fileStorage       Cache, enregistrement, partage
tests/                       Calculs, et vraies conversions avec mesure de la hauteur
```

## Vérifications

```bash
npm run typecheck
npm test          # nécessite ffmpeg et ffprobe dans le PATH pour les tests de conversion
```
