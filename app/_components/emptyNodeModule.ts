const unavailable = (): never => {
  throw new Error("Node-only API called in the browser");
};

export default {};
export { unavailable };
