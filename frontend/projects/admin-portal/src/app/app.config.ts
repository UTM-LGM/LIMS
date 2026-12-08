import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideLimsAuth } from 'shared-ui';
import { environment } from '../environments/environment';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideLimsAuth({
      apiBaseUrl: environment.apiBaseUrl,
      userType: 'Staff',
      allowedRoles: ['Admin', 'SystemManager'],
      loginPath: '/login',
      homePath: '/',
      changePasswordPath: '/change-password',
      storagePrefix: 'lims.admin',
    }),
  ],
};
