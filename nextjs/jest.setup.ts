import '@testing-library/jest-dom';
import 'whatwg-fetch';

// Provide vi shim for Jest
// @ts-ignore
if (!(global as any).vi) {
  // @ts-ignore
  (global as any).vi = {
    fn: jest.fn.bind(jest) as any,
    spyOn: jest.spyOn.bind(jest) as any,
  };
}


