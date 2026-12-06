declare global {
  namespace App {
    interface Locals {
      admin: { id: string; username: string } | null;
    }
    interface Platform {
      context?: {
        waitUntil(promise: Promise<unknown>): void;
      };
    }
  }
}

export {};
