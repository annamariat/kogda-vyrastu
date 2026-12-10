import { ChangeEvent, FC, useState } from 'react';
import { FormattedMessage } from 'react-intl';
import styled from 'styled-components';
import { uploadImage } from '../services/api/uploads';

const MAX_SIZE = 2 * 1024 * 1024; // 2 МБ — столько же разрешает сервер
const ACCEPT = 'image/png,image/jpeg,image/gif,image/webp';

const Row = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  margin-top: -8px;
  font-size: 14px;
  color: ${({ theme }) => theme.secondaryText};
`;

// Настоящий input[type=file] прячем, а нажимаем на подпись к нему
const Label = styled.label`
  cursor: pointer;
  color: ${({ theme }) => theme.button.blue.default};
  input { display: none; }
`;

const ErrorText = styled.span`
  color: ${({ theme }) => theme.markedText};
`;

const readAsDataUrl = (file: File) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result));
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(file);
});

interface ImageUploadButtonProps {
  // Что сделать со ссылкой на загруженную картинку
  onUploaded: (url: string) => void;
}

/**
  * Кнопка «Загрузить с компьютера»: выбираешь файл — он уходит на сервер,
  * а ссылка на него подставляется в поле картинки.
*/
const ImageUploadButton: FC<ImageUploadButtonProps> = ({ onUploaded }) => {
  const [status, setStatus] = useState<'idle' | 'loading' | 'done'>('idle');
  const [errorId, setErrorId] = useState<string | null>(null);

  const onChange = async (evt: ChangeEvent<HTMLInputElement>) => {
    const input = evt.target;
    const file = input.files?.[0];
    // Сбрасываем выбор, чтобы тот же файл можно было выбрать ещё раз
    input.value = '';
    if (!file) return;

    setErrorId(null);
    if (!ACCEPT.split(',').includes(file.type)) {
      setErrorId('uploadWrongType');
      return;
    }
    if (file.size > MAX_SIZE) {
      setErrorId('uploadTooBig');
      return;
    }

    setStatus('loading');
    try {
      const url = await uploadImage(await readAsDataUrl(file));
      onUploaded(url);
      setStatus('done');
    } catch {
      setStatus('idle');
      setErrorId('uploadFailed');
    }
  };

  return (
    <Row>
      <Label>
        <input
          type='file'
          accept={ACCEPT}
          disabled={status === 'loading'}
          onChange={(evt) => { onChange(evt).catch(() => {}); }} />
        <FormattedMessage id='uploadImage' />
      </Label>
      {status === 'loading' && <FormattedMessage id='uploadLoading' />}
      {status === 'done' && !errorId && <FormattedMessage id='uploadDone' />}
      {errorId && (
        <ErrorText>
          <FormattedMessage id={errorId} />
        </ErrorText>
      )}
    </Row>
  );
};

export default ImageUploadButton;
