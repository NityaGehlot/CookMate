import { useWindowDimensions } from 'react-native';
import { lookColors } from './look';

export const colors = {
  /** page, ink, accent, petal, line, mute and alert, which the dark look changes. */
  ...lookColors,
  aubergine: '#34143A', // behind photos and the login page
  aubergineSoft: '#4B2652', // fields on aubergine
  beet: '#A61E68', // main buttons, always with white on them
  coral: '#FF6F5B', // the login button only
  leaf: '#2F7A52', // done and success
  danger: '#C22B35', // buttons that delete
  white: '#FFFFFF', // on photos and colored buttons
};

export const fonts = {
  heading: 'Gabarito_800ExtraBold',
  title: 'Gabarito_700Bold',
  body: 'NunitoSans_500Medium',
  strong: 'NunitoSans_700Bold',
};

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
