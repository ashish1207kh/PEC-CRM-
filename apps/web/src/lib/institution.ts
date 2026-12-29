'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from './api';
import { COLLEGE_SETTINGS } from '../data/repos';

export interface PublicInstitution {
  id?: string;
  code: string;
  name: string;
  tneaCode: string | null;
  subtitle: string | null;
  accreditation: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
}

export interface PublicDepartment {
  id?: string;
  code: string;
  name: string;
}

export interface PublicProgramme {
  id?: string;
  code: string;
  name: string;
  degreeLevel: string;
}

export interface PublicInstitutionProfile {
  institution: PublicInstitution;
  departments: PublicDepartment[];
  programmes: PublicProgramme[];
  courses: Array<{ id?: string; code: string; name: string; durationYears: number }>;
}

const FALLBACK_PROFILE: PublicInstitutionProfile = {
  institution: {
    code: 'PEC01',
    name: 'Prathyusha Engineering College, Chennai',
    tneaCode: '1110',
    subtitle: COLLEGE_SETTINGS.subtitle,
    accreditation: 'AICTE Approved • NAAC A+ • NBA Accredited',
    address: 'Poonamallee - Tiruvallur Road, Aranvayal Kuppam Village, Aranvayal Post, Tiruvallur - 602025',
    phone: '044-27620331 / +91-9585504013',
    email: 'admissions@prathyusha.edu.in',
    website: 'https://prathyusha.edu.in',
  },
  departments: [
    { code: 'AIDS', name: 'Artificial Intelligence & Data Science' },
    { code: 'AIML', name: 'CSE (Artificial Intelligence & Machine Learning)' },
    { code: 'BT', name: 'Bio-Technology' },
    { code: 'CSBS', name: 'Computer Science & Business Systems' },
    { code: 'CSCS', name: 'CSE (Cyber Security)' },
    { code: 'CSE', name: 'Computer Science & Engineering' },
    { code: 'ECE', name: 'Electronics & Communication Engineering' },
    { code: 'EEE', name: 'Electrical & Electronics Engineering' },
    { code: 'IT', name: 'Information Technology' },
    { code: 'MBA', name: 'Management Studies' },
    { code: 'MECH', name: 'Mechanical Engineering' },
    { code: 'SH', name: 'Sciences & Humanities' },
  ],
  programmes: [
    { id: 'p-1', code: 'BE-CSE', name: 'B.E. Computer Science & Engineering', degreeLevel: 'UG' },
    { id: 'p-2', code: 'BTECH-AIDS', name: 'B.Tech. AI & Data Science', degreeLevel: 'UG' },
    { id: 'p-3', code: 'BE-AIML', name: 'B.E. CSE (AI & Machine Learning)', degreeLevel: 'UG' },
    { id: 'p-4', code: 'BE-ECE', name: 'B.E. Electronics & Communication Engineering', degreeLevel: 'UG' },
    { id: 'p-5', code: 'BTECH-IT', name: 'B.Tech. Information Technology', degreeLevel: 'UG' },
    { id: 'p-6', code: 'BTECH-CSBS', name: 'B.Tech. CSBS (TCS)', degreeLevel: 'UG' },
    { id: 'p-7', code: 'BE-CSCS', name: 'B.E. CSE (Cyber Security)', degreeLevel: 'UG' },
    { id: 'p-8', code: 'BTECH-BT', name: 'B.Tech. Bio-Technology', degreeLevel: 'UG' },
    { id: 'p-9', code: 'BE-EEE', name: 'B.E. Electrical & Electronics Engineering', degreeLevel: 'UG' },
    { id: 'p-10', code: 'BE-MECH', name: 'B.E. Mechanical Engineering', degreeLevel: 'UG' },
    { id: 'p-11', code: 'MBA-FT', name: 'MBA Master of Business Administration', degreeLevel: 'PG' },
  ],
  courses: [],
};

const cachedProfiles = new Map<string, PublicInstitutionProfile>();

export function usePublicInstitutionProfile(code = 'PEC01') {
  const key = code.trim().toUpperCase() || 'PEC01';
  const [, refresh] = useState(0);
  const [loadedKey, loaded] = useState('');

  const fetchAndCache = useCallback(async () => {
    if (key === 'UNSELECTED') return;
    try {
      const profile = await apiFetch<PublicInstitutionProfile>(
        `/setup/public-profile?institutionCode=${encodeURIComponent(key)}`,
      );
      if (profile?.institution?.code?.toUpperCase() === key) {
        cachedProfiles.set(key, profile);
        refresh((n) => n + 1);
      }
    } catch {
      // Retain only this client's cached public profile.
    } finally {
      loaded(key);
    }
  }, [key]);

  useEffect(() => {
    if (cachedProfiles.has(key)) return;
    const timer = setTimeout(() => void fetchAndCache(), 200);
    return () => clearTimeout(timer);
  }, [key, fetchAndCache]);

  const data =
    cachedProfiles.get(key) ??
    (key === 'PEC01'
      ? FALLBACK_PROFILE
      : {
          ...FALLBACK_PROFILE,
          departments: [],
          programmes: [],
          courses: [],
          institution: {
            code: key,
            name: key === 'UNSELECTED' ? '' : key,
            tneaCode: null,
            subtitle: null,
            accreditation: null,
            address: null,
            phone: null,
            email: null,
            website: null,
          },
        });

  return { ...data, loaded: loadedKey === key || cachedProfiles.has(key), reload: fetchAndCache };
}
