// The @modal slot holds a dialog route only while one is open (BIG-283); on every other page,
// loaded directly, it holds nothing.
export default function Default() {
  return null;
}
