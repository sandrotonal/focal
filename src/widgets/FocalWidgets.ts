// TypeScript's platform-neutral fallback. Metro resolves .native.tsx on iOS/Android
// and .web.ts on web so @expo/ui and expo-widgets stay out of the web bundle.
export {
  getFocalLiveActivityFactory,
  getFocalWidget,
  type FocalLiveActivityProps,
  type FocalWidgetProps,
} from './FocalWidgets.web';
