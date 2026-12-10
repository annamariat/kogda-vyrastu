import { FC, useEffect, useState } from 'react';
import { FormattedMessage } from 'react-intl';
import { useNavigate } from 'react-router-dom';
import styled from 'styled-components';
import { mobileViewThreshold, tabletBreakpoint } from '../constants';
import {
  AdminUserRow, getAllUsers, Role, setAdmin,
} from '../services/api/users';
import { get as getTokens } from '../services/auth';
import { useSelector } from '../services/hooks';
import { HeaderTwoText, RegularText } from '../ui-lib';
import { BasicNormalButton } from '../ui-lib/buttons';

const Page = styled.main`
  display: flex;
  justify-content: center;
  margin: 56px 0 40px;
  position: relative;
  z-index: 10;
`;

const Column = styled.div`
  display: flex;
  flex-direction: column;
  /* Отступы входят в ширину, иначе на планшете страница шире экрана */
  box-sizing: border-box;
  min-width: 0;
  gap: 24px;
  width: 100%;
  max-width: 960px;

  @media screen and (max-width: ${tabletBreakpoint}px) {
    padding: 0 24px;
  }
  @media screen and (max-width: ${mobileViewThreshold}px) {
    padding: 0 20px;
  }
`;

// Если таблица не помещается, она прокручивается сама, а не вся страница
const TableWrapper = styled.div`
  overflow-x: auto;
  max-width: 100%;
`;

const Table = styled.table`
  width: 100%;
  border-collapse: collapse;

  th, td {
    padding: 12px 8px;
    text-align: left;
    vertical-align: middle;
    border-bottom: 1px solid ${({ theme }) => theme.dividerColor};
  }

  th {
    color: ${({ theme }) => theme.secondaryText};
    font-weight: 500;
  }
`;

const Note = styled.span`
  color: ${({ theme }) => theme.secondaryText};
`;

const ErrorText = styled.p`
  margin: 0;
  color: ${({ theme }) => theme.markedText};
`;

// Подписи и цвет кнопки для обычного пользователя и администратора
const ROW_VIEW = {
  admin: { role: 'adminRoleAdmin', action: 'adminRevoke', color: 'red' },
  user: { role: 'adminRoleUser', action: 'adminMakeAdmin', color: 'blue' },
};

/**
  * Панель администратора: таблица пользователей,
  * где можно назначить администратора или отозвать эту роль.
  * Видна только администраторам.
*/
const Admin: FC = () => {
  const navigate = useNavigate();
  const { id: myId, roles, username } = useSelector((state) => state.profile);
  const isAdmin = roles.includes(Role.Admin);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [errorId, setErrorId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    // Не вошёл — на страницу входа
    if (!getTokens().accessToken) {
      navigate('/login');
      return;
    }
    // Данные пользователя ещё не пришли — ждём
    if (!username) return;
    if (!isAdmin) {
      navigate('/');
      return;
    }
    getAllUsers()
      .then(setUsers)
      .catch(() => setErrorId('adminLoadFailed'));
  }, [isAdmin, username, navigate]);

  const onToggle = async (user: AdminUserRow) => {
    const makeAdmin = !user.roles.includes(Role.Admin);
    setBusyId(user._id);
    setErrorId(null);
    try {
      const updated = await setAdmin(user._id, makeAdmin);
      setUsers((list) => list.map((item) => (item._id === updated._id ? updated : item)));
    } catch {
      setErrorId('adminSaveFailed');
    } finally {
      setBusyId(null);
    }
  };

  if (!isAdmin) {
    return null;
  }

  return (
    <Page>
      <Column>
        <HeaderTwoText>
          <FormattedMessage id='adminTitle' />
        </HeaderTwoText>
        <RegularText size='medium' weight={400}>
          <FormattedMessage id='adminHint' />
        </RegularText>
        {errorId && (
          <ErrorText>
            <FormattedMessage id={errorId} />
          </ErrorText>
        )}
        <TableWrapper>
          <Table>
            <thead>
              <tr>
                <th><FormattedMessage id='adminColUser' /></th>
                <th><FormattedMessage id='adminColEmail' /></th>
                <th><FormattedMessage id='adminColRole' /></th>
                <th aria-label='actions' />
              </tr>
            </thead>
            <tbody>
              {users.map((user) => {
                const view = user.roles.includes(Role.Admin) ? ROW_VIEW.admin : ROW_VIEW.user;
                const isMe = user._id === myId || user.id === myId;
                return (
                  <tr key={user._id}>
                    <td>{user.nickname || user.username}</td>
                    <td>{user.email}</td>
                    <td>
                      <FormattedMessage id={view.role} />
                    </td>
                    <td>
                      {isMe && (
                        <Note>
                          <FormattedMessage id='adminYou' />
                        </Note>
                      )}
                      {!isMe && (
                        <BasicNormalButton
                          type='button'
                          colorScheme={view.color}
                          disabled={busyId === user._id}
                          onClick={() => { onToggle(user).catch(() => {}); }}>
                          <FormattedMessage id={view.action} />
                        </BasicNormalButton>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        </TableWrapper>
      </Column>
    </Page>
  );
};

export default Admin;
