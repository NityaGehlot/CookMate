import { useWindowDimensions } from 'react-native';

export const colors = {
  aubergine: '#34143A', // text, login background
  aubergineSoft: '#4B2652', // fields on aubergine
  beet: '#A61E68', // main actions
  coral: '#FF6F5B', // the login button only
  petal: '#F8EDF5', // quiet surfaces and fields
  line: '#E6D3E3',
  leaf: '#2F7A52', // done and success
  mute: '#775F7C', // secondary text
  danger: '#C22B35',
  white: '#FFFFFF',
};

export const fonts = {
  heading: 'Gabarito_800ExtraBold',
  title: 'Gabarito_700Bold',
  body: 'NunitoSans_500Medium',
  strong: 'NunitoSans_700Bold',
};

/** True when there's room for the side menu and wider layouts. */
export const useWide = () => useWindowDimensions().width >= 900;
