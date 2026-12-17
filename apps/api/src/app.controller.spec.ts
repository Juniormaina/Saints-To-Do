import { describe, expect, it } from 'vitest';
import { AppController } from './app.controller';
import { AppService } from './app.service';

describe('AppController', () => {
  it('returns the service health status', () => {
    const appController = new AppController(new AppService());
    expect(appController.getHealth()).toEqual({ status: 'ok' });
  });
});
