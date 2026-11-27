import { Controller, Get, Query } from '@nestjs/common';
import { Public } from '../common/decorators/public.decorator';
import { AuthService } from './auth.service';
import { LoginQueryDto } from './dto/login-query.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  /**
   * GET /auth/login?username=&password= → { accessToken }
   *
   * Contrato del enunciado (§7, §9). Las credenciales viajan en la URL porque
   * así lo exige la prueba (riesgo documentado en D-S6). El filtro de errores
   * no registra la query string. El header X-Jwt-Secret se ignora (D-S1).
   */
  @Public()
  @Get('login')
  login(@Query() query: LoginQueryDto): Promise<{ accessToken: string }> {
    return this.auth.login(query.username, query.password);
  }
}
