FROM php:8.4-apache
RUN php -r 'exit(extension_loaded("curl") ? 0 : 1);'
COPY src/ /var/www/src/
COPY public/ /var/www/html/
