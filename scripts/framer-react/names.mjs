/** Turns Framer's layer, property and field names into code-friendly ones. */

const words = (text) =>
  String(text)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f']/g, "")
    .replace(/([a-z\d])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .split(/[^A-Za-z\d]+/)
    .filter(Boolean);

const capital = (word) => word[0].toUpperCase() + word.slice(1).toLowerCase();

export const kebab = (text) =>
  words(text)
    .map((word) => word.toLowerCase())
    .join("-");

export const pascal = (text) => {
  const name = words(text).map(capital).join("");
  return /^\d/.test(name) ? `Layout${name}` : name;
};

export const camel = (text) => {
  const name = pascal(text);
  return name ? name[0].toLowerCase() + name.slice(1) : name;
};

/** Hands out names, adding a number when one is taken. */
export const uniqueNames = (taken = [], joiner = "") => {
  const used = new Set(taken);
  return (wanted) => {
    let name = wanted;
    for (let count = 2; used.has(name); count += 1) {
      name = `${wanted}${joiner}${count}`;
    }
    used.add(name);
    return name;
  };
};
