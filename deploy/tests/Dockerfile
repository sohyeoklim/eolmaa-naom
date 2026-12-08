FROM mysql:8.4
USER root
RUN microdnf install -y util-linux && microdnf clean all
COPY backup-db.sh restore-db.sh compose.yml /validation/deploy/
COPY tests/backup-restore.sh tests/fixture-docker.sh tests/fixture-aws.sh tests/fixture-oci.sh /validation/tests/
RUN mkdir -p /validation/bin && \
    cp /validation/tests/fixture-docker.sh /validation/bin/docker && \
    cp /validation/tests/fixture-aws.sh /validation/bin/aws && \
    cp /validation/tests/fixture-oci.sh /validation/bin/oci && \
    chmod 755 /validation/bin/docker /validation/bin/aws /validation/bin/oci && \
    touch /validation/fixture.env
