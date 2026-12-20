import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Modal } from 'antd';
import { terminateSession } from '../../utils/authSession';
import './LogoutButton.scss';

interface LogoutButtonProps {
  type?: 'primary' | 'default' | 'danger' | 'text';
  danger?: boolean;
  className?: string;
  showText?: boolean;
}

export const LogoutButton: React.FC<LogoutButtonProps> = ({
  danger = true,
  className,
  showText = true,
}) => {
  const navigate = useNavigate();

  const performLogout = async () => {
    await terminateSession({
      callBackend: true,
      notifyMessage: 'Session terminated successfully.',
      redirectToLogin: false,
    });
    navigate('/login', { replace: true });
  };

  const handleLogoutClick = () => {
    Modal.confirm({
      title: 'Logout Confirmation',
      content: 'Are you sure you want to log out of the portal?',
      okText: 'Logout',
      okType: 'danger',
      cancelText: 'Cancel',
      onOk() {
        return performLogout();
      },
    });
  };

  return (
    <button
      type="button"
      className={`logout-button ${danger ? 'danger' : ''} ${className || ''}`.trim()}
      onClick={handleLogoutClick}
    >
      ⎋ {showText && 'Logout'}
    </button>
  );
};
