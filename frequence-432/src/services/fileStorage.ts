/** Fichiers : espace de travail temporaire, enregistrement définitif et partage. */
import { Directory, File, Paths } from 'expo-file-system';
import { Album, requestPermissionsAsync } from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { FORMATS } from '../constants/audio';
import type { ConversionSettings, OutputFormat } from '../types';
import { buildOutputName } from './fileNames';

const workRoot = () => new Directory(Paths.cache, 'frequence-432');
const pickerRoot = () => new Directory(Paths.cache, 'DocumentPicker');

function removeDirectory(directory: Directory): void {
  if (directory.exists) directory.delete();
}

/**
 * À appeler au lancement. Un système mobile peut tuer l'app sans prévenir : c'est donc
 * au démarrage suivant qu'on élimine à coup sûr les restes de la session précédente.
 */
export function purgeTemporaryFiles(): void {
  for (const directory of [workRoot(), pickerRoot()]) {
    try {
      removeDirectory(directory);
    } catch (error) {
      console.warn('Nettoyage du cache impossible', error);
    }
  }
}

function trackDirectory(trackId: string): Directory {
  const directory = new Directory(workRoot(), trackId);
  directory.create({ intermediates: true, idempotent: true });
  return directory;
}

export function scratchUri(trackId: string, name: string): string {
  return new File(trackDirectory(trackId), name).uri;
}

/** Dossier neuf à chaque conversion : l'ancienne version reste écoutable pendant ce temps. */
export function createOutput(
  trackId: string,
  sourceName: string,
  settings: ConversionSettings,
): { uri: string; fileName: string } {
  const fileName = buildOutputName(sourceName, settings);
  const directory = new Directory(trackDirectory(trackId), `sortie-${Date.now()}`);
  directory.create({ intermediates: true, idempotent: true });
  return { uri: new File(directory, fileName).uri, fileName };
}

export function deleteOutput(uri: string): void {
  removeDirectory(new File(uri).parentDirectory);
}

export function deleteTrackFiles(trackId: string, importedUri: string): void {
  removeDirectory(new Directory(workRoot(), trackId));
  const imported = new File(importedUri);
  if (imported.exists) imported.delete();
}

export function assertFreeSpace(requiredBytes: number): void {
  // Deux copies coexistent brièvement : fichier de travail et fichier enregistré.
  if (Paths.availableDiskSpace < requiredBytes * 2) {
    throw new Error('Espace de stockage insuffisant pour cette conversion.');
  }
}

/** Enregistre une copie durable et renvoie son emplacement lisible par l'utilisateur. */
export async function saveToDevice(
  uri: string,
  fileName: string,
  targetHz: number,
): Promise<string> {
  const albumName = `${targetHz} Hz`;

  if (Platform.OS === 'android') {
    // Depuis Android 11, une app ajoute ses propres fichiers à MediaStore sans permission.
    if (Number(Platform.Version) < 30) {
      const permission = await requestPermissionsAsync(false, ['audio']);
      if (!permission.granted) {
        throw new Error('Autorisez l’accès au stockage pour enregistrer le fichier converti.');
      }
    }
    await Album.create(albumName, [uri], false);
    return `Musique › ${albumName}`;
  }

  // La photothèque iOS refuse l'audio : le fichier va dans Documents, visible dans Fichiers.
  const directory = new Directory(Paths.document, albumName);
  directory.create({ intermediates: true, idempotent: true });

  let destination = new File(directory, fileName);
  for (let copy = 2; destination.exists; copy += 1) {
    destination = new File(directory, fileName.replace(/(\.[^.]+)$/, ` ${copy}$1`));
  }
  await new File(uri).copy(destination);
  return `Fichiers › Fréquence 432 › ${albumName}`;
}

export async function shareAudio(uri: string, format: OutputFormat): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('Le partage n’est pas disponible sur cet appareil.');
  }
  await Sharing.shareAsync(uri, {
    mimeType: FORMATS[format].mimeType,
    UTI: FORMATS[format].uti,
    dialogTitle: 'Partager le fichier converti',
  });
}
