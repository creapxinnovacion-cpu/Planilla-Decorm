import '@testing-library/jest-dom';

// Polyfills for browser environment in tests if needed
if (typeof window !== 'undefined') {
  window.alert = () => {};
  window.confirm = () => true;
  window.print = () => {};
}
