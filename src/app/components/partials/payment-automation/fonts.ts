import { Inter, Manrope } from "next/font/google";

const manrope = Manrope({ subsets: ["latin", "latin-ext", "cyrillic"], display: "swap", variable: "--font-manrope" });
const inter = Inter({ subsets: ["latin", "latin-ext", "cyrillic"], display: "swap", variable: "--font-inter" });

export const FONT_VARIABLES = `${manrope.variable} ${inter.variable}`;
