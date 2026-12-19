import React from 'react';
import { useCentre } from '../../context/CentreContext';
import { TermlyRankingsBoard } from './TermlyRankingsBoard';

export const TermlyRankingsPage: React.FC = () => {
  const { selectedCentreId, isCrossCentre } = useCentre();

  return (
    <TermlyRankingsBoard
      centreId={isCrossCentre ? selectedCentreId : null}
      embedded={false}
    />
  );
};
