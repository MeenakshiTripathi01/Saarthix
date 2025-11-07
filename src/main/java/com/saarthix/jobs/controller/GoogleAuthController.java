package com.saarthix.jobs.controller;

import com.saarthix.jobs.model.User;
import com.saarthix.jobs.repository.UserRepository;
import com.saarthix.jobs.security.JwtService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.io.IOException;
import java.util.Map;

@RestController
public class GoogleAuthController {

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private JwtService jwtService;

    @GetMapping("/api/auth/google/success")
    public Map<String, Object> success(HttpServletRequest request, HttpServletResponse response) throws IOException {
        OAuth2User user = extractPrincipal(request);

        if (user == null) {
            return Map.of("error", "No user data found — login may not be complete yet");
        }

        // Extract Google user details
        String email = user.getAttribute("email");
        String name = user.getAttribute("name");
        String picture = user.getAttribute("picture");

        // User persistence is handled inside CustomOAuth2UserService.
        // We just fetch the stored user for response/token generation.
        User existingUser = userRepository.findByEmail(email).orElse(null);
        if (existingUser == null) {
            System.out.println("⚠️ Google user not found right after login. Falling back to response attributes.");
        }

        // Generate JWT token
        String token = jwtService.generateToken(email);

        Map<String, Object> payload = Map.of(
                "name", name,
                "email", email,
                "picture", picture,
                "token", token,
                "message", "✅ Google Login Successful!"
        );

        response.setContentType("application/json");
        return payload;
    }

    @GetMapping("/api/auth/google/failure")
    public Map<String, Object> failure() {
        return Map.of("error", "❌ Google Login Failed");
    }

    private OAuth2User extractPrincipal(HttpServletRequest request) {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();

        if (isInvalid(authentication)) {
            HttpSession session = request.getSession(false);
            if (session != null) {
                Object context = session.getAttribute("SPRING_SECURITY_CONTEXT");
                if (context instanceof SecurityContext securityContext) {
                    authentication = securityContext.getAuthentication();
                }
            }
        }

        if (isInvalid(authentication)) {
            if (request.getUserPrincipal() instanceof Authentication requestAuth) {
                authentication = requestAuth;
            }
        }

        if (authentication instanceof OAuth2AuthenticationToken token) {
            Object principal = token.getPrincipal();
            if (principal instanceof OAuth2User oauth2User) {
                return oauth2User;
            }
        }

        return null;
    }

    private boolean isInvalid(Authentication authentication) {
        return authentication == null
                || authentication instanceof AnonymousAuthenticationToken
                || !(authentication instanceof OAuth2AuthenticationToken);
    }
}
