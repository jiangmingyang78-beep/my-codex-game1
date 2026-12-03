export const palette = {
  grass: ["233847", "304D50", "46654F", "6D8653", "A1AB60", "DAD184"],
  stone: ["282C40", "403B50", "605060", "82695E", "AD896F", "D6B78C"],
  ice: ["20334F", "325576", "467E98", "79ACB4", "B6D5CA", "F4EBCB"],
  fire: ["472C49", "743853", "A74A47", "D76E41", "F3A957", "FFE599"],
  metal: ["202538", "343A55", "505878", "777F93", "ABB1AD", "E3D9BA"],
  wood: ["302A40", "50384A", "704B49", "986943", "C49460", "EDD09A"],
  petal: ["392D4B", "644267", "9B5F84", "C8819B", "EAA6AE", "FCE0CE"],
  jade: ["213445", "2B5557", "367570", "53998A", "84B9A0", "CCDEAE"],
  violet: ["242940", "3B3C66", "575782", "797AA0", "A5A6C6", "D5D2DF"],
} as const;
export type Material = keyof typeof palette;
