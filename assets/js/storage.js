// A small wrapper keeps localStorage access in one place and handles browser errors.
export class StorageService {
  get(key, fallbackValue) {
    try {
      const rawValue = window.localStorage.getItem(key);
      return rawValue === null ? fallbackValue : JSON.parse(rawValue);
    } catch (error) {
      console.error(`Could not read localStorage key "${key}".`, error);
      return fallbackValue;
    }
  }

  set(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      console.error(`Could not save localStorage key "${key}".`, error);
      return false;
    }
  }

  remove(key) {
    try {
      window.localStorage.removeItem(key);
    } catch (error) {
      console.error(`Could not remove localStorage key "${key}".`, error);
    }
  }
}
