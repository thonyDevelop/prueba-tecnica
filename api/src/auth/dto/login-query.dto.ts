import { IsNotEmpty, IsString } from 'class-validator';

/** Query de GET /auth/login?username=&password= (contrato del enunciado, §7). */
export class LoginQueryDto {
  @IsString({ message: 'username debe ser texto' })
  @IsNotEmpty({ message: 'username es obligatorio' })
  username!: string;

  @IsString({ message: 'password debe ser texto' })
  @IsNotEmpty({ message: 'password es obligatorio' })
  password!: string;
}
