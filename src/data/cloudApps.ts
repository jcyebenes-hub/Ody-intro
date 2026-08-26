import { CustomTvApp } from '../types';

export interface CloudApkItem extends CustomTvApp {
  cloudDownloadUrl: string;
  categoryName: string;
  sourceName: string;
  rating?: string;
  compatibility: 'tv' | 'mobile' | 'universal';
}

export const CLOUD_REPOSITORY_APPS: CloudApkItem[] = [];
