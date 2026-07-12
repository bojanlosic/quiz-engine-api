import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AppService } from './app.service';
import { Public } from './auth/decorators/public.decorator';

@ApiTags('Health')
@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Public()
  @ApiOperation({ summary: 'Check whether the API process is running' })
  @ApiOkResponse({
    schema: { example: { status: 'ok' } },
  })
  @Get('health')
  getHealth(): { status: string } {
    return this.appService.getHealth();
  }
}
