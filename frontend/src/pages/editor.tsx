import React from 'react';
import styled from 'styled-components';
import { useNavigate } from 'react-router-dom';
import { get as getTokens } from '../services/auth';
import EditorForm from '../widgets/forms/editor-form';

const Page = styled.section`
  width: 100%;
  margin: 40px 0 40px 0;
  position: relative;
  z-index: 10;
  display: flex;
  justify-content: center;
`;

const Editor = () => {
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
      <EditorForm />
    </Page>
  );
};

export default Editor;
