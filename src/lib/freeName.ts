// "My voice", or "My voice 2" when there is one already.
export const freeName = (name: string, taken: string[]): string => {
  if (!taken.includes(name)) return name;
  let number = 2;
  while (taken.includes(`${name} ${number}`)) number += 1;
  return `${name} ${number}`;
};
