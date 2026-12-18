import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { apiClient } from '../config/axios';
import { hasAnyRole } from '../utils/authRoles';

export interface CentreDTO {
  id: number;
  code: string;
  name: string;
  address: string | null;
  phone: string | null;
  defaultTuitionFee: number;
  isActive: boolean;
}

interface CentreContextValue {
  centres: CentreDTO[];
  loading: boolean;
  selectedCentreId: number | null;
  setSelectedCentreId: (id: number | null) => void;
  isCrossCentre: boolean;
  userCentreId: number | null;
  userCentreName: string | null;
  refreshCentres: () => Promise<void>;
}

const CentreContext = createContext<CentreContextValue>({
  centres: [],
  loading: false,
  selectedCentreId: null,
  setSelectedCentreId: () => {},
  isCrossCentre: false,
  userCentreId: null,
  userCentreName: null,
  refreshCentres: async () => {},
});

export const getCentreTagColor = (codeOrName?: string | null): string => {
  if (!codeOrName) return 'default';
  const normalized = codeOrName.toUpperCase();
  if (normalized.includes('OWU')) return 'blue';
  if (normalized.includes('AGB')) return 'green';
  if (normalized.includes('ACADEMY') || normalized.includes('ALL') || normalized.includes('GENERAL')) return 'purple';
  return 'geekblue';
};

export const CentreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [centres, setCentres] = useState<CentreDTO[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  const authInfo = useMemo(() => {
    try {
      const raw = localStorage.getItem('pfa_user');
      if (!raw) return { isCrossCentre: false, userCentreId: null as number | null, userCentreName: null as string | null };
      const user = JSON.parse(raw);
      const isCrossCentre = hasAnyRole(user?.roles, ['ROLE_ADMIN', 'ROLE_DIRECTOR', 'ADMIN', 'DIRECTOR']);
      const userCentreId = user?.centreId ? Number(user.centreId) : null;
      const userCentreName = user?.centreName || null;
      return { isCrossCentre, userCentreId, userCentreName };
    } catch {
      return { isCrossCentre: false, userCentreId: null as number | null, userCentreName: null as string | null };
    }
  }, []);

  const [selectedCentreId, setSelectedCentreIdState] = useState<number | null>(() => {
    if (!authInfo.isCrossCentre) {
      return authInfo.userCentreId;
    }
    const stored = sessionStorage.getItem('pfa_selected_centre_id');
    return stored ? Number(stored) : null;
  });

  const setSelectedCentreId = useCallback(
    (id: number | null) => {
      if (!authInfo.isCrossCentre) return; // Coaches cannot switch away from their assigned centre
      setSelectedCentreIdState(id);
      if (id === null) {
        sessionStorage.removeItem('pfa_selected_centre_id');
      } else {
        sessionStorage.setItem('pfa_selected_centre_id', String(id));
      }
    },
    [authInfo.isCrossCentre]
  );

  const refreshCentres = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/centres');
      const data = res.data?.body || res.data || [];
      if (Array.isArray(data)) {
        setCentres(data);
      }
    } catch (err) {
      console.error('Failed to load academy centres:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshCentres();
  }, [refreshCentres]);

  return (
    <CentreContext.Provider
      value={{
        centres,
        loading,
        selectedCentreId: authInfo.isCrossCentre ? selectedCentreId : authInfo.userCentreId,
        setSelectedCentreId,
        isCrossCentre: authInfo.isCrossCentre,
        userCentreId: authInfo.userCentreId,
        userCentreName: authInfo.userCentreName,
        refreshCentres,
      }}
    >
      {children}
    </CentreContext.Provider>
  );
};

export const useCentre = () => useContext(CentreContext);
