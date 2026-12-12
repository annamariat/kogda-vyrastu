import {
  ChangeEventHandler,
  FC,
  FormEventHandler,
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
} from 'react';
import { FormattedMessage } from 'react-intl';
import { useNavigate, useParams } from 'react-router-dom';
import styled from 'styled-components';
import { useDispatch, useSelector } from '../../services/hooks';
import MarkdownText from '../markdown-text';
import ImageUploadButton from '../image-upload-button';
import MarkdownToolbar from '../markdown-toolbar';

import {
  articleDeleteClear,
  articlePatchClear,
  articlePostClear,
  openConfirm,
  setBody,
  setDescription,
  setImage,
  setTags,
  setTitle,
} from '../../store';
import {
  getArticleThunk,
  patchArticleThunk,
  postArticleThunk,
} from '../../thunks';
import {
  ButtonContainer,
  ButtonsWrapper,
  Form,
  FormContainer,
  FormTitle,
  InputFieldset,
} from './forms-styles';

import {
  DeletePostButton,
  FieldAboutArticle,
  FieldNameArticle,
  FieldTags,
  FieldTextArticle,
  FieldUrl,
  PublishPostButton,
  SavePostButton,
} from '../../ui-lib';

// Визуальный редактор грузим отдельно и только когда его включили
const VisualEditor = lazy(() => import('../visual-editor'));

const MarkdownBar = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  margin-top: -12px;
  color: ${({ theme }) => theme.secondaryText};
  font-size: 14px;
`;

const PreviewToggle = styled.button`
  padding: 0;
  border: none;
  background: none;
  cursor: pointer;
  font: inherit;
  color: ${({ theme }) => theme.button.blue.default};
`;

const ErrorText = styled.p`
  margin: 0;
  color: ${({ theme }) => theme.markedText};
`;

// Сервер не примет название длиннее (см. articles.validation.ts)
const TITLE_MAX_LENGTH = 30;

const PreviewBox = styled.div`
  min-height: 300px;
  padding: 16px;
  border-radius: 8px;
  box-shadow: inset 0 0 0 1px ${({ theme }) => theme.secondaryText};
`;

const EditorForm: FC = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const {
    title, description, body, tags, image,
  } = useSelector((state) => state.forms.article) ?? {};
  const {
    isArticleFetching,
    isArticlePostingSucceeded,
    isArticlePatchingSucceeded,
    isArticleRemoved,
    isArticlePatching,
    isArticlePosting,
    errorObject,
  } = useSelector((state) => state.api);
  const { slug } = useParams();
  const initialArticle = useSelector((state) => state.view.article);
  const myUsername = useSelector((state) => state.profile.username);
  const [isPosted, setPostRequested] = useState(false);
  const [isRemoving, setRemoveState] = useState(false);
  // Предпросмотр: показать, как будет выглядеть текст с разметкой Markdown
  const [isPreview, setPreview] = useState(false);
  // Визуальный редактор: текст сразу выглядит оформленным
  const [isVisual, setVisual] = useState(false);
  // Обёртка поля текста: через неё кнопки разметки находят выделение
  const bodyFieldRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (initialArticle?.tags) {
      dispatch(setTags(initialArticle.tags.map((tag) => tag.label).toString()));
    }
  }, [initialArticle, dispatch]);

  useEffect(
    () => {
      if (isPosted && isArticlePatchingSucceeded) {
        dispatch(articlePatchClear());
        // Статья ушла на модерацию — показываем её в профиле с меткой
        navigate(`/profile/${myUsername}`);
      } else if (isPosted && isArticlePostingSucceeded) {
        dispatch(articlePostClear());
        navigate(`/profile/${myUsername}`);
      } else if (isArticleRemoved && isRemoving) {
        dispatch(articleDeleteClear());
        navigate('/');
      }
    },
    [
      dispatch,
      navigate,
      isPosted,
      isArticlePostingSucceeded,
      isArticlePatchingSucceeded,
      isArticleRemoved,
      myUsername,
      isRemoving],
  );

  useEffect(() => {
    if (slug && !title) {
      dispatch(getArticleThunk(slug));
    }
  }, [slug, dispatch, title]);

  if (slug && isArticleFetching) {
    return <div>Подождите...</div>;
  }

  const onChangeTitle: ChangeEventHandler<HTMLInputElement> = (evt) => {
    dispatch(setTitle(evt.target.value));
  };

  const onChangeDescription: ChangeEventHandler<HTMLTextAreaElement> = (evt) => {
    dispatch(setDescription(evt.target.value));
    // eslint-disable-next-line no-param-reassign
    evt.target.style.height = `${evt.target.scrollHeight + 2}px`;
  };

  const onChangeBody: ChangeEventHandler<HTMLTextAreaElement> = (evt) => {
    dispatch(setBody(evt.target.value));
    // eslint-disable-next-line no-param-reassign
    evt.target.style.height = `${evt.target.scrollHeight + 2}px`;
  };

  const onChangeTags: ChangeEventHandler<HTMLInputElement> = (evt) => {
    dispatch(setTags(evt.target.value));
  };

  const onChangeImage: ChangeEventHandler<HTMLInputElement> = (evt) => {
    dispatch(setImage(evt.target.value));
  };

  const titleValue = title === '' ? '' : title || initialArticle?.title || '';
  const isTitleTooLong = titleValue.length > TITLE_MAX_LENGTH;
  // Ошибку сервера показываем только после попытки сохранить
  const errorText = isPosted && !isArticlePosting && !isArticlePatching && errorObject
    ? Object.values(errorObject.errors ?? {})[0]
    : '';

  const submitForm: FormEventHandler<HTMLFormElement> = (evt) => {
    evt.preventDefault();
    if (isTitleTooLong) {
      return;
    }
    setPostRequested(true);
    if (initialArticle && initialArticle.id) {
      dispatch(patchArticleThunk(initialArticle.id));
    } else {
      dispatch(postArticleThunk());
    }
  };

  const deleteArticle = () => {
    setRemoveState(true);
    dispatch(openConfirm());
  };
  const makeButtons = () => (
    slug ? (
      <ButtonsWrapper>
        <SavePostButton disabled={isArticleFetching} />
        <DeletePostButton onClick={deleteArticle} />
      </ButtonsWrapper>
    ) : (
      <PublishPostButton disabled={isArticleFetching || isArticlePatching || isArticlePosting} />
    )
  );

  const makeMessageId = () => {
    if (slug) {
      return 'editArticle';
    }
    return 'newArticle';
  };

  const bodyValue = body === '' ? '' : body || initialArticle?.body || '';
  const previewToggleId = isPreview ? 'markdownEdit' : 'markdownPreview';
  const modeToggleId = isVisual ? 'markdownMode' : 'visualMode';
  const toggleVisual = () => {
    setPreview(false);
    setVisual(!isVisual);
  };

  return (
    <FormContainer>
      <FormTitle>
        <FormattedMessage id={makeMessageId()} />
      </FormTitle>
      <Form onSubmit={submitForm}>
        <InputFieldset rowGap={24}>
          <FieldNameArticle
            value={titleValue}
            error={isTitleTooLong}
            errorText={`Название — не больше ${TITLE_MAX_LENGTH} символов, сейчас ${titleValue.length}`}
            onChange={onChangeTitle} />
          <FieldAboutArticle
            value={
              description === '' ? ''
                : description || initialArticle?.description || ''
            }
            onChange={onChangeDescription} />
          <FieldUrl
            value={image === '' ? '' : image || initialArticle?.image || ''}
            onChange={onChangeImage} />
          <ImageUploadButton onUploaded={(url) => dispatch(setImage(url))} />
          <MarkdownBar>
            <PreviewToggle type='button' onClick={toggleVisual}>
              <FormattedMessage id={modeToggleId} />
            </PreviewToggle>
          </MarkdownBar>
          {isVisual && (
            <Suspense fallback={<FormattedMessage id='visualLoading' />}>
              <VisualEditor
                value={bodyValue}
                onChange={(value) => dispatch(setBody(value))} />
            </Suspense>
          )}
          {!isVisual && (
            <MarkdownToolbar
              fieldRef={bodyFieldRef}
              value={bodyValue}
              onChange={(value) => dispatch(setBody(value))}
              disabled={isPreview} />
          )}
          {!isVisual && isPreview && (
            <PreviewBox>
              <MarkdownText text={bodyValue} />
            </PreviewBox>
          )}
          {!isVisual && !isPreview && (
            <div ref={bodyFieldRef}>
              <FieldTextArticle
                value={bodyValue}
                onChange={onChangeBody}
                minHeight={300} />
            </div>
          )}
          {isVisual && (
            <MarkdownBar>
              <FormattedMessage id='visualHint' />
            </MarkdownBar>
          )}
          {!isVisual && (
            <MarkdownBar>
              <FormattedMessage id='markdownHint' />
              <PreviewToggle type='button' onClick={() => setPreview(!isPreview)}>
                <FormattedMessage id={previewToggleId} />
              </PreviewToggle>
            </MarkdownBar>
          )}
          <FieldTags
            value={tags === '' ? '' : tags || ''}
            onChange={onChangeTags} />
          {errorText && <ErrorText>{errorText}</ErrorText>}
        </InputFieldset>
        <ButtonContainer>
          {makeButtons()}
        </ButtonContainer>
      </Form>
    </FormContainer>
  );
};

export default EditorForm;
