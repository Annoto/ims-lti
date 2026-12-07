const should = require('should');

const shared = require('./shared');
const lti = require('../');

describe('LTI.Extensions.Outcomes', () => {
  before(() => {
    this.server = shared.outcomesWebServer();
    this.provider = new lti.Provider('key', 'secret');

    this.server.listen(1337, '127.0.0.1');

    const req = {
      url: '/test',
      method: 'POST',
      body: {
        ext_outcome_data_values_accepted: 'text,url',
        lis_outcome_service_url: 'http://127.0.0.1:1337/service/url',
        lis_result_sourcedid: '12',
        lti_message_type: 'basic-lti-launch-request',
        lti_version: 'LTI-1p0',
      },
      get() {
        return 'localhost';
      },
    };

    this.provider.parse_request(req);
  });

  after(() => {
    this.server.close();
    this.server = null;
  });

  describe('replace', () => {
    it('should be able to send a valid request', next => {
      this.provider.outcome_service.send_replace_result(0.5, (err, result) => {
        should.not.exist(err);
        result.should.equal(true);
        next();
      });
    });

    it('should handle a result higher than 1', () => {
      this.provider.outcome_service.send_replace_result(5, (err, result) => {
        should.exist(err);
        result.should.equal(false);
      });
    });

    it('should handle a result lower than 0', () => {
      this.provider.outcome_service.send_replace_result(-5, (err, result) => {
        should.exist(err);
        result.should.equal(false);
      });
    });

    it('should handle a result that is undefined', () => {
      this.provider.outcome_service.send_replace_result(null, (err, result) => {
        should.exist(err);
        result.should.equal(false);
      });
    });

    it('should be able to send a text payload', () => {
      this.provider.outcome_service.send_replace_result_with_text(
        0.5,
        'Hello, world!',
        (err, result) => {
          should.not.exist(err);
          result.should.equal(true);
        }
      );
    });

    it('should be able to send a text payload', () => {
      this.provider.outcome_service.send_replace_result_with_url(
        0.5,
        'http://test.com',
        (err, result) => {
          should.not.exist(err);
          result.should.equal(true);
        }
      );
    });

    it('should not be able to send a payload that the consumer does not support', () => {
      const provider = new lti.Provider('key', 'secret');
      provider.parse_request({
        body: {
          ext_outcome_data_values_accepted: 'url',
          lis_outcome_service_url: 'http://127.0.0.1:1337/service/url',
          lis_result_sourcedid: '12',
        },
      });

      provider.outcome_service.send_replace_result_with_text(
        0.5,
        'Hello, world!',
        (err, result) => {
          should.exist(err);
          result.should.equal(false);
        }
      );
    });

    it('should return the error message from the response', next => {
      const provider = new lti.Provider('key', 'wrong_secret');
      provider.parse_request({
        body: {
          lis_outcome_service_url: 'http://127.0.0.1:1337/service/url',
          lis_result_sourcedid: '12',
        },
      });

      provider.outcome_service.send_replace_result(0, (err, result) => {
        should.exist(err);
        err.message.should.equal('The signature provided is not valid');
        result.should.equal(false);
        next();
      });
    });
  });

  const sendAndCaptureRequest = callback => {
    let headers;
    let body = '';
    let body_length = 0;
    this.server.once('request', req => {
      headers = req.headers;
      req.on('data', chunk => {
        body += chunk;
        body_length += chunk.length;
      });
    });
    this.provider.outcome_service.send_replace_result(0.5, (err, result) => {
      should.not.exist(err);
      result.should.equal(true);
      callback({ headers, body_length, body });
    });
  };

  describe('request headers', () => {
    it('should send a User-Agent naming the library and its version', next => {
      sendAndCaptureRequest(({ headers }) => {
        should(headers).have.property(
          'user-agent',
          `Annoto-LTI/${lti.version}`
        );
        next();
      });
    });

    it('should sign only the OAuth parameters, not the User-Agent', next => {
      sendAndCaptureRequest(({ headers }) => {
        const signed = headers.authorization
          .split(',')
          .map(param => param.split('=')[0]);
        signed.should.eql([
          'OAuth realm',
          'oauth_version',
          'oauth_nonce',
          'oauth_timestamp',
          'oauth_consumer_key',
          'oauth_body_hash',
          'oauth_signature_method',
          'oauth_signature',
        ]);
        next();
      });
    });

    it('should keep sending the XML Content-Type', next => {
      sendAndCaptureRequest(({ headers }) => {
        should(headers).have.property('content-type', 'application/xml');
        next();
      });
    });

    it('should keep sending the body length as Content-Length', next => {
      sendAndCaptureRequest(({ headers, body_length }) => {
        body_length.should.be.above(0);
        should(headers).have.property('content-length', String(body_length));
        next();
      });
    });
  });

  describe('generated identifiers', () => {
    const UUID_V1 = /^[0-9a-f]{8}-[0-9a-f]{4}-1[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
    const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

    const captureIdentifiers = callback => {
      sendAndCaptureRequest(({ headers, body }) => {
        const message_id = /<imsx_messageIdentifier>([^<]*)</.exec(body);
        const nonce = /oauth_nonce="([^"]*)"/.exec(headers.authorization);
        should.exist(message_id);
        should.exist(nonce);
        callback({ message_id: message_id[1], nonce: nonce[1] });
      });
    };

    const captureTwice = callback => {
      captureIdentifiers(first => {
        captureIdentifiers(second => callback({ first, second }));
      });
    };

    it('should identify the message with a version 1 UUID', next => {
      captureIdentifiers(ids => {
        ids.message_id.should.match(UUID_V1);
        next();
      });
    });

    it('should identify each message differently', next => {
      captureTwice(({ first, second }) => {
        first.message_id.should.not.equal(second.message_id);
        next();
      });
    });

    it('should send a version 4 UUID as the oauth_nonce', next => {
      captureIdentifiers(ids => {
        ids.nonce.should.match(UUID_V4);
        next();
      });
    });

    it('should send a different oauth_nonce on each request', next => {
      captureTwice(({ first, second }) => {
        first.nonce.should.not.equal(second.nonce);
        next();
      });
    });
  });

  describe('read', () => {
    it('should be able to read a result given an id', next => {
      this.provider.outcome_service.send_read_result((err, result) => {
        should.not.exist(err);
        result.should.equal(0.5);
        next();
      });
    });
  });

  describe('delete', () => {
    it('should be able to delete a result given an id', next => {
      this.provider.outcome_service.send_delete_result((err, result) => {
        should.not.exist(err);
        result.should.equal(true);
        next();
      });
    });
  });
});
