/**
 * The nav's icons: Hugeicons "stroke sharp", the set Pretext uses, copied
 * here as drawings only (scripts: the main repo's @hugeicons-pro package),
 * so the app needs no icon package. Each is a list of SVG elements, drawn in
 * currentColor by NavIcon.
 */

export type IconPart = [string, Record<string, string>];

export const NAV_ICONS = {
  billing: [
    [
      "path",
      {
        d: "M2 4H22V20H2V4Z",
        strokeLinecap: "square",
        strokeWidth: "1.5",
      },
    ],
    [
      "path",
      {
        d: "M2 9H22",
        strokeLinecap: "square",
        strokeWidth: "1.5",
      },
    ],
    [
      "path",
      {
        d: "M14 15L18 15",
        strokeLinecap: "square",
        strokeWidth: "1.5",
      },
    ],
  ],
  desk: [
    [
      "path",
      {
        d: "M15.5 5.5L18 3L21 6L18.5 8.5M15.5 5.5L9 12L8 16L12 15L18.5 8.5M15.5 5.5L18.5 8.5",
        strokeLinejoin: "round",
        strokeWidth: "1.5",
      },
    ],
    [
      "path",
      {
        d: "M11 5H3V21H19V13",
        strokeLinejoin: "round",
        strokeWidth: "1.5",
      },
    ],
  ],
  feed: [
    [
      "path",
      {
        d: "M19.5 19.4998C19.5 11.2155 12.7843 4.49982 4.5 4.49982",
        strokeLinecap: "square",
        strokeWidth: "1.5",
      },
    ],
    [
      "path",
      {
        d: "M12.5 19.4998C12.5 15.0815 8.91828 11.4998 4.5 11.4998",
        strokeLinecap: "square",
        strokeWidth: "1.5",
      },
    ],
    [
      "path",
      {
        d: "M5.25 18.9998H5M5.5 18.9998C5.5 19.276 5.27614 19.4998 5 19.4998C4.72386 19.4998 4.5 19.276 4.5 18.9998C4.5 18.7237 4.72386 18.4998 5 18.4998C5.27614 18.4998 5.5 18.7237 5.5 18.9998Z",
        strokeLinecap: "round",
        strokeWidth: "1.5",
      },
    ],
  ],
  integrations: [
    [
      "path",
      {
        d: "M15.5 2V6M8.5 6V2",
        strokeLinecap: "square",
        strokeLinejoin: "round",
        strokeWidth: "1.5",
      },
    ],
    [
      "path",
      {
        d: "M18.0004 6H6V12L9.5 17H14.5L18 12L18.0004 6Z",
        strokeWidth: "1.5",
      },
    ],
    [
      "path",
      {
        d: "M12 17V22",
        strokeLinecap: "square",
        strokeLinejoin: "round",
        strokeWidth: "1.5",
      },
    ],
    [
      "path",
      {
        d: "M11 9H13",
        strokeLinecap: "square",
        strokeLinejoin: "round",
        strokeWidth: "1.5",
      },
    ],
  ],
  people: [
    [
      "path",
      {
        d: "M18.4995 20.5C18.2663 17.5685 15.8417 15.2477 12.8079 15.0521L11.9994 15C11.7107 15.0076 11.4415 15.0178 11.1876 15.0298C8.18069 15.1723 5.73034 17.5974 5.49945 20.5",
        strokeLinecap: "square",
        strokeWidth: "1.5",
      },
    ],
    [
      "path",
      {
        d: "M15.2494 9.25C15.2494 11.0449 13.7944 12.5 11.9995 12.5C10.2045 12.5 8.74946 11.0449 8.74946 9.25C8.74946 7.45507 10.2045 6 11.9995 6C13.7944 6 15.2494 7.45507 15.2494 9.25Z",
        strokeLinecap: "square",
        strokeWidth: "1.5",
      },
    ],
    [
      "path",
      {
        d: "M5.50249 8.5C5.17908 7.99485 4.99158 7.39432 4.99158 6.75C4.99158 4.95507 6.44665 3.5 8.24157 3.5C8.68752 3.5 9.1125 3.58982 9.49939 3.75235",
        strokeLinecap: "square",
        strokeWidth: "1.5",
      },
    ],
    [
      "path",
      {
        d: "M18.4963 8.5C18.8197 7.99485 19.0072 7.39432 19.0072 6.75C19.0072 4.95507 17.5521 3.5 15.7572 3.5C15.3113 3.5 14.8863 3.58982 14.4994 3.75235",
        strokeLinecap: "square",
        strokeWidth: "1.5",
      },
    ],
    [
      "path",
      {
        d: "M22.0007 17.9996C21.8207 15.7374 19.9995 13.5 17.9995 13",
        strokeLinecap: "square",
        strokeWidth: "1.5",
      },
    ],
    [
      "path",
      {
        d: "M1.99927 17.9996C2.17923 15.7374 4.00049 13.5 6.00049 13",
        strokeLinecap: "square",
        strokeWidth: "1.5",
      },
    ],
  ],
  published: [
    [
      "path",
      {
        d: "M15.2014 21.4996L21.5 2.5L2.50001 8.551L11.5065 12.4935L15.2014 21.4996Z",
        strokeLinejoin: "round",
        strokeWidth: "1.5",
      },
    ],
    [
      "path",
      {
        d: "M11.4999 12.5L14.9999 9",
        strokeLinejoin: "round",
        strokeWidth: "1.5",
      },
    ],
  ],
  review: [
    [
      "path",
      {
        d: "M11 21.9981L3.00004 21.9981L3 3.5L7.00004 3.5M15 3.5L19 3.5L19 14",
        strokeLinecap: "square",
        strokeWidth: "1.5",
      },
    ],
    [
      "path",
      {
        d: "M13.5 2H8.5C7.67157 2 7 2.67157 7 3.5C7 4.32843 7.67157 5 8.5 5H13.5C14.3284 5 15 4.32843 15 3.5C15 2.67157 14.3284 2 13.5 2Z",
        strokeLinecap: "square",
        strokeWidth: "1.5",
      },
    ],
    [
      "path",
      {
        d: "M7 15H10.4286M7 11H15",
        strokeLinecap: "square",
        strokeWidth: "1.5",
      },
    ],
    [
      "path",
      {
        d: "M21 17L16 22L14 20",
        strokeLinecap: "square",
        strokeWidth: "1.5",
      },
    ],
  ],
  signOut: [
    [
      "path",
      {
        d: "M15.5 7.86859V7.34663C15.5 5.90823 14.4791 4.67225 13.0665 4.40061L6.06655 3.05446C4.21637 2.69866 2.5 4.1164 2.5 6.00048V17.9995C2.5 19.8836 4.21636 21.3013 6.06654 20.9455L13.0665 19.5994C14.4791 19.3278 15.5 18.0918 15.5 16.6534V16.1314",
        strokeLinecap: "square",
        strokeWidth: "1.5",
      },
    ],
    [
      "path",
      {
        d: "M18.5 14.9995L21.5 11.9995L18.5 8.99953M21 11.9995H8.5",
        strokeLinecap: "square",
        strokeWidth: "1.5",
      },
    ],
  ],
  voice: [
    [
      "path",
      {
        d: "M7.5 6.5C7.5 4.01472 9.51472 2 12 2C14.4853 2 16.5 4.01472 16.5 6.5V11.5C16.5 13.9853 14.4853 16 12 16C9.51472 16 7.5 13.9853 7.5 11.5V6.5Z",
        strokeLinecap: "square",
        strokeWidth: "1.5",
      },
    ],
    [
      "path",
      {
        d: "M12 19H11.5828C8.07267 19 5.07706 16.4623 4.5 13M12 19H12.4172C15.9273 19 18.9229 16.4623 19.5 13M12 19V22",
        strokeLinecap: "square",
        strokeWidth: "1.5",
      },
    ],
  ],
  wire: [
    [
      "path",
      {
        d: "M10 8.00623H19M10 12.0118H13M19 12.0118H16M10 16.0174H13M19 16.0174H16",
        strokeLinejoin: "round",
        strokeWidth: "1.5",
      },
    ],
    [
      "path",
      {
        d: "M7.0182 7.5276L7.04695 18.0855C7.05059 19.4222 5.97266 20.5078 4.64171 20.5078M7.0182 7.5276H2.03906L2.06785 18.0987C2.07147 19.4303 3.14727 20.5078 4.47308 20.5078H4.64171M7.0182 7.5276L7.04479 3.60336C7.04516 3.54833 7.08969 3.50391 7.14449 3.50391H21.9357C21.9909 3.50391 22.0356 3.54886 22.0354 3.60424L22.0084 17.6564C22.059 19.5262 20.9786 20.391 19.6421 20.5078H4.64171",
        strokeWidth: "1.5",
      },
    ],
  ],
} satisfies Record<string, IconPart[]>;

export type NavIconName = keyof typeof NAV_ICONS;
