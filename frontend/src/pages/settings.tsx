import React from 'react';
import styled from 'styled-components';
import { useNavigate } from 'react-router-dom';
import SettingsForm from '../widgets/forms/settings-form';
import InviteWidget from '../widgets/invite-widget';
import { get as getTokens } from '../services/auth';

const Page = styled.section`
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
`;

const Settings = () => {
  const navigate = useNavigate();
  React.useEffect(() => {
    // Проверяем токен, а не данные пользователя: после обновления страницы
    // они приходят с сервера не сразу, и раньше нас зря уводило на вход
    if (!getTokens().accessToken) {
      navigate('/login');
    }
  }, [navigate]);

  return (
    <Page>
      <SettingsForm />
      <InviteWidget />
    </Page>
  );
};

export default Settings;
