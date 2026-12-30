import { useWindowDimensions } from 'react-native';

export const colors = {
  ink: '#181C1C', // text, and behind photos
  wine: '#64000D', // main actions and big panels
  wineSoft: '#86101E', // fields and buttons on wine
  flame: '#FF4B34', // what to press on wine, likes, and what's selected
  ivory: '#F3F0E9', // quiet surfaces and fields
  sand: '#D4B896', // secondary text on wine
  line: '#DDD6C8',
  leaf: '#2F6B4A', // done and success
  mute: '#655F56', // secondary text
  danger: '#C8202F',
  white: '#FFFFFF',
};

export const fonts = {
  heading: 'InstrumentSerif_400Regular',
  italic: 'InstrumentSerif_400Regular_Italic',
  title: 'DMSans_600SemiBold',
  body: 'DMSans_400Regular',
  strong: 'DMSans_600SemiBold',
};

/** Corners of buttons, fields, photos and panels. */
export const radius = 6;

export const useWindowWidth = () => useWindowDimensions().width;

/** True on computers: the menu moves to the left side and pages use wider layouts. */
export const useWide = () => useWindowWidth() >= 900;

/** Widths of the menu on the left: with names, or just icons on smaller windows. */
export const sideNav = { full: 244, icons: 76, fullFrom: 1240 };

/** How much of the window is left for the page beside the menu. */
export const useContentWidth = () => {
  const width = useWindowWidth();
  return width < 900 ? width : width - (width >= sideNav.fullFrom ? sideNav.full : sideNav.icons);
};
