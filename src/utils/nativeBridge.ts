import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

export function isNativeAndroid(): boolean {
  return Capacitor.isNativePlatform();
}

export async function syncNativeStatusBar(darkMode: boolean): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await StatusBar.setStyle({ style: darkMode ? Style.Dark : Style.Light });
    await StatusBar.setBackgroundColor({ color: darkMode ? '#090D16' : '#F8FAFC' });
  } catch {
    // Ignore on platforms/devices where status bar styling is unsupported
  }
}

export async function hapticTap(level: 'light' | 'medium' | 'heavy' = 'light'): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const style =
      level === 'heavy'
        ? ImpactStyle.Heavy
        : level === 'medium'
        ? ImpactStyle.Medium
        : ImpactStyle.Light;
    await Haptics.impact({ style });
  } catch {
    // Ignore if haptics unavailable
  }
}

function sanitizeFilename(name: string): string {
  const cleaned = name.replace(/[^a-zA-Z0-9._-]/g, '_');
  return cleaned || `aura-file-${Date.now()}`;
}

export async function shareOrDownloadBase64(
  base64Data: string,
  filename: string,
  title?: string
): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  try {
    const safeName = sanitizeFilename(filename);
    const pureBase64 = base64Data.includes(',') ? base64Data.split(',')[1] : base64Data;
    await Filesystem.writeFile({
      path: safeName,
      data: pureBase64,
      directory: Directory.Cache,
      recursive: true
    });
    const uriRes = await Filesystem.getUri({
      path: safeName,
      directory: Directory.Cache
    });
    await Share.share({
      title: title || safeName,
      files: [uriRes.uri],
      dialogTitle: 'Simpan atau Bagikan File'
    });
    return true;
  } catch {
    // User canceled share sheet or plugin unavailable — return false so caller does not break
    return false;
  }
}

