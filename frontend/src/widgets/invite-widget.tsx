import { FC, useEffect, useState } from 'react';
import { FormattedMessage } from 'react-intl';
import styled, { keyframes } from 'styled-components';
import { createInvite } from '../services/api/invites';
import { HeaderThreeText, RegularText } from '../ui-lib';
import { BasicNormalButton } from '../ui-lib/buttons';

const Wrapper = styled.section`
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
  max-width: 720px;
  margin: 0 auto 56px;
  padding: 0 20px;
  box-sizing: border-box;
`;

const Row = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 24px;
`;

const Code = styled.code`
  font-size: 22px;
  letter-spacing: 2px;
  padding: 4px 12px;
  border-radius: 8px;
  background: rgba(0, 0, 0, 0.06);
`;

// Ссылка видна целиком: если кнопка копирования не сработает,
// её можно выделить и скопировать вручную
const LinkField = styled.input`
  width: 100%;
  padding: 8px 12px;
  border: 1px solid ${({ theme }) => theme.dividerColor};
  border-radius: 8px;
  box-sizing: border-box;
  font: inherit;
  color: inherit;
  background: none;
`;

const LinkButton = styled.button`
  padding: 0;
  border: none;
  background: none;
  cursor: pointer;
  font: inherit;
  text-decoration: underline;
  color: ${({ theme }) => theme.button.blue.default};
`;

// Сообщение плавно исчезает за 3 секунды
const fadeOut = keyframes`
  0%, 70% { opacity: 1; }
  100% { opacity: 0; }
`;

const Toast = styled.span`
  color: ${({ theme }) => theme.secondaryText};
  animation: ${fadeOut} 3s ease forwards;
`;

const ErrorText = styled.span`
  color: ${({ theme }) => theme.markedText};
`;

/**
  * Блок «Пригласить друга»: кнопка создаёт одноразовый код,
  * рядом показывается код, полная ссылка и кнопка «Скопировать ссылку-приглашение».
*/
const InviteWidget: FC = () => {
  const [code, setCode] = useState('');
  const [isLoading, setLoading] = useState(false);
  const [messageId, setMessageId] = useState<string | null>(null);
  // Меняется при каждом копировании, чтобы анимация сообщения начиналась заново
  const [messageKey, setMessageKey] = useState(0);

  const link = code ? `${window.location.origin}/registration?invite=${code}` : '';

  // Убираем сообщение со страницы, когда оно исчезло
  useEffect(() => {
    if (!messageId) return undefined;
    const timer = setTimeout(() => setMessageId(null), 3000);
    return () => clearTimeout(timer);
  }, [messageId, messageKey]);

  const onCreate = async () => {
    setLoading(true);
    setMessageId(null);
    try {
      setCode(await createInvite());
    } catch {
      setMessageId('inviteFailed');
    } finally {
      setLoading(false);
    }
  };

  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setMessageId('inviteCopied');
    } catch {
      setMessageId('inviteCopyFailed');
    }
    setMessageKey((key) => key + 1);
  };

  return (
    <Wrapper>
      <HeaderThreeText>
        <FormattedMessage id='inviteTitle' />
      </HeaderThreeText>
      <RegularText size='medium' weight={400}>
        <FormattedMessage id='inviteHint' />
      </RegularText>
      <Row>
        <BasicNormalButton
          type='button'
          colorScheme='blue'
          disabled={isLoading}
          onClick={() => { onCreate().catch(() => {}); }}>
          <FormattedMessage id='inviteCreate' />
        </BasicNormalButton>
        {code && <Code>{code}</Code>}
      </Row>
      {code && (
        <LinkField
          readOnly
          value={link}
          aria-label='Ссылка-приглашение'
          onFocus={(evt) => evt.target.select()}
          onClick={(evt) => evt.currentTarget.select()} />
      )}
      {code && (
        <Row>
          <LinkButton type='button' onClick={() => { onCopy().catch(() => {}); }}>
            <FormattedMessage id='inviteCopy' />
          </LinkButton>
          {messageId === 'inviteCopied' && (
            <Toast key={messageKey}>
              <FormattedMessage id='inviteCopied' />
            </Toast>
          )}
        </Row>
      )}
      {messageId && messageId !== 'inviteCopied' && (
        <ErrorText>
          <FormattedMessage id={messageId} />
        </ErrorText>
      )}
    </Wrapper>
  );
};

export default InviteWidget;
