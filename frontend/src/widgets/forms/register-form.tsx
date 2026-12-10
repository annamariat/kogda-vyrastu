import { useNavigate, useSearchParams } from 'react-router-dom';
import React, {
  ChangeEventHandler, FC, FormEventHandler, useEffect, useState,
} from 'react';
import styled from 'styled-components';
import { FormattedMessage } from 'react-intl';
import { useSelector, useDispatch } from '../../services/hooks';
import {
  changeUsernameRegister,
  changeEmailRegister,
  changePasswordRegister,
  resetFormRegister,
  changeNicknameRegister,
  changeInviteCodeRegister,
  clearErrorObject,
} from '../../store';
import { registerThunk } from '../../thunks';
import {
  ButtonContainer, Form, FormContainer, FormLoginLink, FormTitle, InputFieldset,
} from './forms-styles';
import {
  FieldEmail, FieldInviteCode, FieldLogin, FieldNick, FieldPassword, RegisterButton,
} from '../../ui-lib';

const ErrorText = styled.p`
  margin: 0;
  color: ${({ theme }) => theme.markedText};
`;

const RegisterForm: FC = () => {
  const {
    username, email, password, nickname, inviteCode,
  } = useSelector((state) => state.forms.register);
  const { isUserRegistering, errorObject } = useSelector((state) => state.api);
  // Ссылка-приглашение выглядит так: /registration?invite=7F3A9C21
  const [searchParams] = useSearchParams();
  const inviteFromLink = searchParams.get('invite') ?? '';
  // Показываем ошибку только после попытки зарегистрироваться
  const [isSubmitted, setSubmitted] = useState(false);
  const errorText = isSubmitted && !isUserRegistering && errorObject
    ? Object.values(errorObject.errors)[0]
    : '';
  const { isLoggedIn } = useSelector((state) => state.system);
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const onChangeEmail : ChangeEventHandler<HTMLInputElement> = (evt) => {
    dispatch(changeEmailRegister(evt.target.value));
  };

  const onChangePassword : ChangeEventHandler<HTMLInputElement> = (evt) => {
    dispatch(changePasswordRegister(evt.target.value));
  };

  const onChangeUsername : ChangeEventHandler<HTMLInputElement> = (evt) => {
    dispatch(changeUsernameRegister(evt.target.value));
  };

  const onChangeNickname : ChangeEventHandler<HTMLInputElement> = (evt) => {
    dispatch(changeNicknameRegister(evt.target.value));
  };

  const onChangeInviteCode : ChangeEventHandler<HTMLInputElement> = (evt) => {
    dispatch(changeInviteCodeRegister(evt.target.value));
  };

  const submitForm : FormEventHandler<HTMLFormElement> = (evt) => {
    evt.preventDefault();
    dispatch(clearErrorObject());
    setSubmitted(true);
    dispatch(registerThunk());
  };

  useEffect(() => {
    if (isLoggedIn) {
      navigate('/');
    }
    dispatch(resetFormRegister());
    // Пришли по ссылке-приглашению — код уже заполнен
    if (inviteFromLink) {
      dispatch(changeInviteCodeRegister(inviteFromLink));
    }
  }, [dispatch, isLoggedIn, navigate, inviteFromLink]);

  return (
    <FormContainer>
      <FormTitle>
        <FormattedMessage id='register' />
      </FormTitle>
      <FormLoginLink to='/login'>
        <FormattedMessage id='userLogin' />
      </FormLoginLink>
      <Form onSubmit={submitForm}>
        <InputFieldset rowGap={16}>
          <FieldLogin value={username ?? ''} onChange={onChangeUsername} />
          <FieldNick value={nickname ?? ''} onChange={onChangeNickname} />
          <FieldEmail value={email ?? ''} onChange={onChangeEmail} />
          <FieldPassword value={password ?? ''} onChange={onChangePassword} />
          <FieldInviteCode value={inviteCode ?? ''} onChange={onChangeInviteCode} />
          {errorText && <ErrorText>{errorText}</ErrorText>}
        </InputFieldset>
        <ButtonContainer>
          <RegisterButton disabled={isUserRegistering} />
        </ButtonContainer>
      </Form>
    </FormContainer>
  );
};

export default RegisterForm;
