import { Platform } from 'react-native';
import * as nativeModule from './notifications.native';
import * as webModule from './notifications.web';

const isWeb = Platform.OS === 'web';
const active = isWeb ? webModule : nativeModule;

export const getNotificationPermissionStatus = active.getNotificationPermissionStatus;
export const requestNotificationPermission = active.requestNotificationPermission;
export const openNotificationSettings = active.openNotificationSettings;
export const startAndroidForegroundTimer = active.startAndroidForegroundTimer;
export const stopAndroidForegroundTimer = active.stopAndroidForegroundTimer;
export const scheduleFocusCompletion = active.scheduleFocusCompletion;
export const cancelFocusCompletion = active.cancelFocusCompletion;
export const showOngoingFocusNotification = active.showOngoingFocusNotification;
export const dismissOngoingFocusNotification = active.dismissOngoingFocusNotification;
export const syncDailyFocusReminders = active.syncDailyFocusReminders;
